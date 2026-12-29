'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { adminRepository } from '@/data/firebase/admin-repository';
import {
  sortUsersWithSelfFirst,
  validateAdminIdentityUpdate,
  type AdminIdentityDraft,
  type AdminUserRecord,
} from '@/domain/auth/user-list-rules';
import {
  useOptionalAuth,
  type AuthSessionUser,
} from '@/features/auth/AuthContext';

export type AdminPortalTab = 'status' | 'accounts';

export interface AdminPortalRepository {
  listAllUsersForAdmin(
    adminAppUid: string,
    options?: { force?: boolean }
  ): Promise<AdminUserRecord[]>;
  setUserApprovalStatus(
    adminAppUid: string,
    targetAuthUid: string,
    status: 'approved' | 'rejected'
  ): Promise<void>;
  updateAthleteIdentity(
    adminAppUid: string,
    targetUser: AdminUserRecord,
    draft: AdminIdentityDraft,
    allUsers: readonly AdminUserRecord[]
  ): Promise<void>;
  setUserRole(
    adminAppUid: string,
    targetAuthUid: string,
    role: 'athlete' | 'admin'
  ): Promise<void>;
}

export interface AdminPortalModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: AuthSessionUser;
  isShadowMode: boolean;
  adminRepo?: AdminPortalRepository;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const INPUT_CLASS =
  'h-[38px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#8B5CF6]';

const SMALL_ACTION_BTN_CLASS =
  'inline-flex h-[32px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

const PRIMARY_SMALL_BTN_CLASS =
  'inline-flex h-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-[#6D28D9] px-3 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hidden && !el.closest('[hidden], [aria-hidden="true"]')
  );
}

function getStatusMeta(status: AdminUserRecord['status']): { label: string; dotColor: string } {
  switch (status) {
    case 'approved':
      return { label: 'Onaylı', dotColor: '#34D399' };
    case 'rejected':
      return { label: 'Reddedildi', dotColor: '#F87171' };
    default:
      return { label: 'Onay Bekliyor', dotColor: '#8B5CF6' };
  }
}

export function AdminPortalModal({
  open,
  onClose,
  currentUser,
  isShadowMode,
  adminRepo,
}: AdminPortalModalProps): React.ReactElement | null {
  const repo = adminRepo ?? adminRepository;
  const auth = useOptionalAuth();
  const syncCurrentUserIdentity = auth?.syncCurrentUserIdentity;
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const openRef = useRef(open);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  onCloseRef.current = onClose;
  openRef.current = open;

  const [activeTab, setActiveTab] = useState<AdminPortalTab>('status');
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Rule 17: Strictly single-target inline editing (closed by default).
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const editingUserIdRef = useRef<string | null>(editingUserId);
  editingUserIdRef.current = editingUserId;
  const [editDraft, setEditDraft] = useState<AdminIdentityDraft>({
    name: '',
    username: '',
    email: '',
  });
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const orderedUsers = useMemo(
    () => sortUsersWithSelfFirst(users, currentUser.appUid),
    [users, currentUser.appUid]
  );

  const pendingCount = useMemo(
    () => orderedUsers.filter((entry) => entry.status === 'pending').length,
    [orderedUsers]
  );

  const isSelfEntry = useCallback(
    (entry: AdminUserRecord): boolean =>
      Boolean(currentUser.appUid && entry.id === currentUser.appUid) ||
      Boolean(currentUser.authUid && entry.authUid && entry.authUid === currentUser.authUid),
    [currentUser.appUid, currentUser.authUid]
  );

  const loadUsers = useCallback(
    async (force = false) => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      setGlobalError(null);
      try {
        const list = await repo.listAllUsersForAdmin(currentUser.appUid, { force });
        if (!mountedRef.current || !openRef.current || requestIdRef.current !== reqId) return;
        setUsers(list);
      } catch (err) {
        if (!mountedRef.current || !openRef.current || requestIdRef.current !== reqId) return;
        setGlobalError(
          err instanceof Error && err.message
            ? err.message
            : 'Kullanıcı listesi yüklenemedi.'
        );
      } finally {
        if (mountedRef.current && openRef.current && requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [currentUser.appUid, repo]
  );

  // Reset transient state and load fresh user list whenever modal opens.
  useEffect(() => {
    if (!open) {
      requestIdRef.current += 1;
      setEditingUserId(null);
      setEditError(null);
      setGlobalError(null);
      setStatusNotice(null);
      setActiveTab('status');
      return;
    }

    void loadUsers(false);
  }, [open, loadUsers]);

  // Body scroll lock, initial focus transfer, Escape handling, and Tab focus trap.
  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (boxRef.current) {
      boxRef.current.scrollTop = 0;
    }
    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else {
      boxRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && boxRef.current) {
        const focusables = getFocusableElements(boxRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          boxRef.current.focus();
          return;
        }

        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement;

        if (event.shiftKey) {
          if (!boxRef.current.contains(active) || active === first) {
            event.preventDefault();
            last.focus();
          }
        } else if (!boxRef.current.contains(active) || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  const handleTabChange = (nextTab: AdminPortalTab): void => {
    setActiveTab(nextTab);
    setGlobalError(null);
    setStatusNotice(null);
    if (nextTab === 'status') {
      setEditingUserId(null);
      setEditError(null);
    }
  };

  const handleStartEdit = (entry: AdminUserRecord): void => {
    if (busyUserId !== null) return;
    setEditingUserId(entry.id);
    setEditDraft({
      name: entry.name,
      username: entry.username,
      email: entry.email ?? '',
    });
    setEditError(null);
    setGlobalError(null);
    setStatusNotice(null);
  };

  const handleCancelEdit = (): void => {
    if (busyUserId !== null) return;
    setEditingUserId(null);
    setEditError(null);
  };

  const handleApprovalChange = async (
    entry: AdminUserRecord,
    nextStatus: 'approved' | 'rejected'
  ): Promise<void> => {
    if (isShadowMode) return;
    const isProtected = isSelfEntry(entry) || entry.id === 'usr_admin';
    if (nextStatus === 'rejected' && (isProtected || entry.role === 'admin')) {
      setGlobalError('Bu hesap reddedilemez.');
      return;
    }
    if (!entry.authUid) {
      setGlobalError('Hedef sporcunun Firebase kimliği bulunamadı.');
      return;
    }

    setBusyUserId(entry.id);
    setGlobalError(null);
    setStatusNotice(null);
    try {
      await repo.setUserApprovalStatus(currentUser.appUid, entry.authUid, nextStatus);
      if (!mountedRef.current || !openRef.current) return;
      setUsers((prev) =>
        prev.map((u) =>
          u.id === entry.id
            ? {
                ...u,
                status: nextStatus,
                ...(nextStatus === 'approved' ? { approvedAt: Date.now() } : {}),
              }
            : u
        )
      );
      setStatusNotice(
        nextStatus === 'approved'
          ? `${entry.name} onaylandı.`
          : `${entry.name} reddedildi.`
      );
    } catch (err) {
      if (!mountedRef.current || !openRef.current) return;
      setGlobalError(
        err instanceof Error && err.message ? err.message : 'Durum güncellenemedi.'
      );
    } finally {
      if (mountedRef.current) {
        setBusyUserId((prev) => (prev === entry.id ? null : prev));
      }
    }
  };

  const handleRoleChange = async (
    entry: AdminUserRecord,
    nextRole: 'athlete' | 'admin'
  ): Promise<void> => {
    if (isShadowMode) return;
    const isProtected = isSelfEntry(entry) || entry.id === 'usr_admin';
    if (nextRole !== 'admin' && isProtected) {
      setGlobalError('Bu hesabın yönetici yetkisi düşürülemez.');
      return;
    }
    if (!entry.authUid) {
      setGlobalError('Hedef sporcunun Firebase kimliği bulunamadı.');
      return;
    }

    setBusyUserId(entry.id);
    setGlobalError(null);
    setStatusNotice(null);
    try {
      await repo.setUserRole(currentUser.appUid, entry.authUid, nextRole);
      if (!mountedRef.current || !openRef.current) return;
      setUsers((prev) =>
        prev.map((u) => (u.id === entry.id ? { ...u, role: nextRole } : u))
      );
      setStatusNotice(
        nextRole === 'admin'
          ? `${entry.name} yönetici yapıldı.`
          : `${entry.name} yetkisi kaldırıldı.`
      );
    } catch (err) {
      if (!mountedRef.current || !openRef.current) return;
      setGlobalError(
        err instanceof Error && err.message ? err.message : 'Yetki güncellenemedi.'
      );
    } finally {
      if (mountedRef.current) {
        setBusyUserId((prev) => (prev === entry.id ? null : prev));
      }
    }
  };

  const handleSaveIdentity = async (
    event: React.FormEvent,
    entry: AdminUserRecord
  ): Promise<void> => {
    event.preventDefault();
    if (isShadowMode || busyUserId !== null) return;
    setEditError(null);
    setGlobalError(null);
    setStatusNotice(null);

    const validation = validateAdminIdentityUpdate(entry.id, editDraft, orderedUsers);
    if (!validation.valid) {
      setEditError(validation.error ?? 'Kimlik bilgileri geçersiz.');
      return;
    }

    if (!entry.authUid) {
      setEditError('Hedef sporcunun Firebase kimliği bulunamadı.');
      return;
    }

    setBusyUserId(entry.id);
    try {
      await repo.updateAthleteIdentity(
        currentUser.appUid,
        entry,
        editDraft,
        orderedUsers
      );
      if (!mountedRef.current || !openRef.current) return;
      setUsers((prev) =>
        prev.map((u) =>
          u.id === entry.id
            ? {
                ...u,
                name: validation.normalized.name,
                username: validation.normalized.username,
                email: validation.normalized.email || null,
              }
            : u
        )
      );
      setEditingUserId((prev) => (prev === entry.id ? null : prev));
      if (editingUserIdRef.current === entry.id) {
        setEditError(null);
      }
      setStatusNotice(`${validation.normalized.name} güncellendi.`);
      if (isSelfEntry(entry) && syncCurrentUserIdentity) {
        syncCurrentUserIdentity({
          name: validation.normalized.name,
          username: validation.normalized.username,
          email: validation.normalized.email || null,
        });
      }
    } catch (err) {
      if (!mountedRef.current || !openRef.current) return;
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Kimlik bilgileri kaydedilemedi.';
      if (editingUserIdRef.current === entry.id) {
        setEditError(msg);
      } else {
        setGlobalError(msg);
      }
    } finally {
      if (mountedRef.current) {
        setBusyUserId((prev) => (prev === entry.id ? null : prev));
      }
    }
  };

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="modal-box flex max-h-[88vh] w-full max-w-[460px] flex-col overflow-hidden rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] text-[#F8FAFC] focus:outline-none"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h2
              id={titleId}
              className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]"
            >
              Yönetici Portalı
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={loading}
              aria-label="Listeyi yenile"
              onClick={() => {
                void loadUsers(true);
              }}
              className="inline-flex h-[32px] items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[11px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              Yenile
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Kapat"
              onClick={onClose}
              className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-[15px] leading-none text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {isShadowMode ? (
            <div
              role="status"
              className="flex items-center gap-2 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[12px] text-[#CBD5E1]"
            >
              <span
                aria-hidden="true"
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <span>Salt-Okunur Doğrulama Modu — yönetici değişiklikleri kapalı.</span>
            </div>
          ) : null}

          {pendingCount > 0 ? (
            <div
              data-testid="pending-approval-banner"
              className="flex items-center justify-between gap-2 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[12px]"
            >
              <div className="flex items-center gap-2 text-[#F8FAFC]">
                <span
                  aria-hidden="true"
                  className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
                />
                <span className="font-medium">
                  Onay Bekleyen: {pendingCount} başvuru
                </span>
              </div>
              {activeTab !== 'status' ? (
                <button
                  type="button"
                  onClick={() => handleTabChange('status')}
                  className="border-0 bg-transparent p-0 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
                >
                  İncele
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Two tabs only: Durumlar & Hesaplar */}
          <div
            role="tablist"
            aria-label="Yönetici sekmeleri"
            className="grid grid-cols-2 border-b border-[rgba(255,255,255,0.06)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'status'}
              onClick={() => handleTabChange('status')}
              className={`relative h-[40px] border-0 bg-transparent text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6] ${
                activeTab === 'status' ? 'text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#CBD5E1]'
              }`}
            >
              Durumlar
              {activeTab === 'status' ? (
                <span
                  aria-hidden="true"
                  className="absolute right-4 bottom-0 left-4 h-[2px] rounded-full bg-[#8B5CF6]"
                />
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'accounts'}
              onClick={() => handleTabChange('accounts')}
              className={`relative h-[40px] border-0 bg-transparent text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6] ${
                activeTab === 'accounts'
                  ? 'text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#CBD5E1]'
              }`}
            >
              Hesaplar
              {activeTab === 'accounts' ? (
                <span
                  aria-hidden="true"
                  className="absolute right-4 bottom-0 left-4 h-[2px] rounded-full bg-[#8B5CF6]"
                />
              ) : null}
            </button>
          </div>

          {globalError ? (
            <div
              role="alert"
              className="flex items-start gap-2 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[12px] text-[#FCA5A5]"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#F87171]"
              />
              <span>{globalError}</span>
            </div>
          ) : null}

          {statusNotice ? (
            <div
              role="status"
              className="flex items-center gap-2 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[12px] text-[#CBD5E1]"
            >
              <span
                aria-hidden="true"
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <span>{statusNotice}</span>
            </div>
          ) : null}

          <div role="tabpanel" className="pt-1">
            {loading && orderedUsers.length === 0 ? (
              <p className="m-0 py-6 text-center text-[13px] text-[#CBD5E1]">
                Liste yükleniyor
              </p>
            ) : orderedUsers.length === 0 ? (
              <p className="m-0 py-6 text-center text-[13px] text-[#94A3B8]">
                Kayıtlı kullanıcı bulunamadı.
              </p>
            ) : (
              <div>
                {orderedUsers.map((entry, index) => {
                  const selfRow = isSelfEntry(entry);
                  const protectedRow = selfRow || entry.id === 'usr_admin';
                  const rowBusy = busyUserId === entry.id;
                  const statusMeta = getStatusMeta(entry.status);
                  const isEditingThis =
                    activeTab === 'accounts' && editingUserId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      data-testid="admin-user-row"
                      data-user-id={entry.id}
                      className={`py-3 ${
                        index < orderedUsers.length - 1
                          ? 'border-b border-[rgba(255,255,255,0.06)]'
                          : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
                              style={{ backgroundColor: statusMeta.dotColor }}
                            />
                            <span className="truncate whitespace-nowrap text-[13px] font-semibold text-[#F8FAFC]">
                              {entry.name}
                            </span>
                            {selfRow ? (
                              <span className="shrink-0 text-[11px] font-bold tracking-[0.04em] text-[#CBD5E1]">
                                SİZ
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#94A3B8]">
                            {entry.username ? (
                              <span className="truncate">@{entry.username}</span>
                            ) : null}
                            {activeTab === 'accounts' ? (
                              <span className="truncate text-[#CBD5E1]">
                                {entry.email || 'E-posta yok'}
                              </span>
                            ) : (
                              <>
                                <span>{statusMeta.label}</span>
                                <span>
                                  {entry.role === 'admin' ? 'Yönetici' : 'Sporcu'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {activeTab === 'accounts' ? (
                          <button
                            type="button"
                            disabled={busyUserId !== null}
                            onClick={() =>
                              isEditingThis
                                ? handleCancelEdit()
                                : handleStartEdit(entry)
                            }
                            className={SMALL_ACTION_BTN_CLASS}
                          >
                            {isEditingThis ? 'Vazgeç' : 'Düzenle'}
                          </button>
                        ) : null}
                      </div>

                      {activeTab === 'status' ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {entry.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                disabled={isShadowMode || rowBusy || !entry.authUid}
                                onClick={() => {
                                  void handleApprovalChange(entry, 'approved');
                                }}
                                className={PRIMARY_SMALL_BTN_CLASS}
                              >
                                Onayla
                              </button>
                              {!protectedRow && entry.role !== 'admin' ? (
                                <button
                                  type="button"
                                  disabled={isShadowMode || rowBusy || !entry.authUid}
                                  onClick={() => {
                                    void handleApprovalChange(entry, 'rejected');
                                  }}
                                  className={SMALL_ACTION_BTN_CLASS}
                                >
                                  Reddet
                                </button>
                              ) : null}
                            </>
                          ) : entry.status === 'rejected' ? (
                            <button
                              type="button"
                              disabled={isShadowMode || rowBusy || !entry.authUid}
                              onClick={() => {
                                void handleApprovalChange(entry, 'approved');
                              }}
                              className={PRIMARY_SMALL_BTN_CLASS}
                            >
                              Onayla
                            </button>
                          ) : (
                            <>
                              {!protectedRow && entry.role === 'athlete' ? (
                                <button
                                  type="button"
                                  disabled={isShadowMode || rowBusy || !entry.authUid}
                                  onClick={() => {
                                    void handleRoleChange(entry, 'admin');
                                  }}
                                  className={SMALL_ACTION_BTN_CLASS}
                                >
                                  Yönetici Yap
                                </button>
                              ) : null}
                              {!protectedRow && entry.role === 'admin' ? (
                                <button
                                  type="button"
                                  disabled={isShadowMode || rowBusy || !entry.authUid}
                                  onClick={() => {
                                    void handleRoleChange(entry, 'athlete');
                                  }}
                                  className={SMALL_ACTION_BTN_CLASS}
                                >
                                  Yetkiyi Al
                                </button>
                              ) : null}
                              {!protectedRow && entry.role !== 'admin' ? (
                                <button
                                  type="button"
                                  disabled={isShadowMode || rowBusy || !entry.authUid}
                                  onClick={() => {
                                    void handleApprovalChange(entry, 'rejected');
                                  }}
                                  className={SMALL_ACTION_BTN_CLASS}
                                >
                                  Reddet
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>
                      ) : null}

                      {isEditingThis ? (
                        <form
                          onSubmit={(event) => {
                            void handleSaveIdentity(event, entry);
                          }}
                          noValidate
                          autoComplete="off"
                          className="mt-3 space-y-2.5 border-t border-[rgba(255,255,255,0.06)] pt-3"
                        >
                          <h3 className="m-0 text-[12px] font-semibold text-[#F8FAFC]">
                            Düzenlenen Kişi: {entry.name}
                          </h3>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-name-${entry.id}`}
                              className="block text-[11px] font-medium text-[#CBD5E1]"
                            >
                              Ad Soyad
                            </label>
                            <input
                              id={`edit-name-${entry.id}`}
                              name={`target_identity_name_${entry.id}`}
                              type="text"
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              value={editDraft.name}
                              onChange={(e) => {
                                setEditDraft((prev) => ({
                                  ...prev,
                                  name: e.target.value,
                                }));
                                setEditError(null);
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-username-${entry.id}`}
                              className="block text-[11px] font-medium text-[#CBD5E1]"
                            >
                              Kullanıcı Adı
                            </label>
                            <input
                              id={`edit-username-${entry.id}`}
                              name={`target_identity_username_${entry.id}`}
                              type="text"
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              value={editDraft.username}
                              onChange={(e) => {
                                setEditDraft((prev) => ({
                                  ...prev,
                                  username: e.target.value,
                                }));
                                setEditError(null);
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`edit-email-${entry.id}`}
                              className="block text-[11px] font-medium text-[#CBD5E1]"
                            >
                              E-posta
                            </label>
                            <input
                              id={`edit-email-${entry.id}`}
                              name={`target_identity_email_${entry.id}`}
                              type="email"
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              value={editDraft.email}
                              onChange={(e) => {
                                setEditDraft((prev) => ({
                                  ...prev,
                                  email: e.target.value,
                                }));
                                setEditError(null);
                              }}
                              className={INPUT_CLASS}
                            />
                          </div>

                          {!entry.authUid ? (
                            <p className="m-0 text-[11px] text-[#94A3B8]">
                              Bulut kimliği eksik.
                            </p>
                          ) : null}

                          {editError ? (
                            <div
                              role="alert"
                              className="flex items-start gap-2 pt-0.5 text-[12px] text-[#FCA5A5]"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#F87171]"
                              />
                              <span>{editError}</span>
                            </div>
                          ) : null}

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={isShadowMode || rowBusy || !entry.authUid}
                              className={PRIMARY_SMALL_BTN_CLASS}
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              disabled={busyUserId !== null}
                              onClick={handleCancelEdit}
                              className={SMALL_ACTION_BTN_CLASS}
                            >
                              İptal
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default AdminPortalModal;
