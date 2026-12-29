'use client';

import React, { useId } from 'react';
import {
  computeMuscleCompartmentMap,
  evaluateCompartmentState,
  type MuscleSourceMode,
  type MuscleSufficiencyItem,
} from '@/domain/analytics/analytics-engine';
import {
  ANATOMY_MUSCLE_PATHS,
  ANATOMY_SUBREGION_SVG_GEOM,
  MUSCLE_DIAGRAM_DEFS,
} from '@/domain/analytics/anatomy-data';
import type { CatalogExercise, MainMuscleKey } from '@/domain/catalog/catalog';
import { resolveAssetUrl } from '@/lib/assets';

export interface AnatomyMapSvgProps {
  muscles: readonly MuscleSufficiencyItem[];
  sourceMode: MuscleSourceMode;
  selectedMuscleId: MainMuscleKey | null;
  selectedSubKey?: string | null;
  catalog?: readonly CatalogExercise[];
  onSelectMuscle: (muscleId: MainMuscleKey, subKey?: string | null) => void;
}

type ZonePrimitive =
  | { kind: 'rect'; x: string; y: string; width: string; height: string }
  | { kind: 'path'; d: string };

const MUSCLE_ORDER: readonly MainMuscleKey[] = [
  'chest',
  'shoulders',
  'biceps',
  'triceps',
  'core',
  'back',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
];

function extractAttr(tag: string, attr: string): string {
  const re = new RegExp(`${attr}=["']([^"']+)["']`, 'i');
  const m = tag.match(re);
  return m?.[1] ?? '0';
}

function parseSvgZonePrimitives(zoneSvg: string): ZonePrimitive[] {
  const out: ZonePrimitive[] = [];
  const tagRe = /<(rect|path)\b([^>]*)\/?>/gi;
  let match: RegExpExecArray | null = null;
  while ((match = tagRe.exec(zoneSvg)) !== null) {
    const tagName = (match[1] ?? '').toLowerCase();
    const attrs = match[2] ?? '';
    if (tagName === 'rect') {
      out.push({
        kind: 'rect',
        x: extractAttr(attrs, 'x'),
        y: extractAttr(attrs, 'y'),
        width: extractAttr(attrs, 'width'),
        height: extractAttr(attrs, 'height'),
      });
    } else if (tagName === 'path') {
      const d = extractAttr(attrs, 'd');
      if (d && d !== '0') {
        out.push({ kind: 'path', d });
      }
    }
  }
  return out;
}

function getSubregionFill(
  isWorked: boolean,
  isPartial: boolean,
  isPlanned: boolean
): string {
  if (isWorked) return '#16A34A';
  if (isPartial || isPlanned) return '#F59E0B';
  return '#EF4444';
}

export function AnatomyMapSvg({
  muscles,
  sourceMode,
  selectedMuscleId,
  selectedSubKey = null,
  catalog,
  onSelectMuscle,
}: AnatomyMapSvgProps): React.ReactElement {
  const clipPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '_');
  const muscleMap = new Map<MainMuscleKey, MuscleSufficiencyItem>();
  for (const m of muscles) {
    muscleMap.set(m.id, m);
  }

  let baseImgUrl = '';
  try {
    baseImgUrl = resolveAssetUrl('diagrams/canva_anatomy_neutral.png');
  } catch {
    baseImgUrl = '';
  }

  return (
    <div className="w-full overflow-hidden rounded-lg bg-[#121024] p-2">
      <svg
        data-testid="anatomy-map-svg"
        viewBox="0 0 1150 1520"
        className="mx-auto block h-auto max-h-[420px] w-full"
        role="img"
        aria-label="10 ana kas ve 31 alt bölge anatomik haritası"
      >
        <defs>
          {MUSCLE_ORDER.map((mId) => {
            const d = ANATOMY_MUSCLE_PATHS[mId];
            if (!d) return null;
            return (
              <clipPath key={mId} id={`${clipPrefix}_${mId}`}>
                <path d={d} />
              </clipPath>
            );
          })}
        </defs>

        <text
          x="226"
          y="36"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="34"
          fontWeight="800"
          letterSpacing="1.5"
        >
          ÖN VÜCUT
        </text>
        <text
          x="902"
          y="36"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="34"
          fontWeight="800"
          letterSpacing="1.5"
        >
          ARKA VÜCUT
        </text>

        <line
          x1="564"
          y1="20"
          x2="564"
          y2="1490"
          stroke="rgba(167, 139, 250, 0.35)"
          strokeWidth="2.5"
          strokeDasharray="8,8"
        />

        {baseImgUrl ? (
          <image
            href={baseImgUrl}
            x="0"
            y="60"
            width="1150"
            height="1475"
            opacity="0.88"
          />
        ) : null}

        {MUSCLE_ORDER.map((mId) => {
          const d = ANATOMY_MUSCLE_PATHS[mId];
          const subGeom = ANATOMY_SUBREGION_SVG_GEOM[mId];
          const def = MUSCLE_DIAGRAM_DEFS[mId];
          const mObj = muscleMap.get(mId);
          if (!d || !subGeom || !def) return null;

          const compMap = mObj
            ? computeMuscleCompartmentMap(mObj, sourceMode, catalog)
            : null;
          const isSelected = selectedMuscleId === mId;

          return (
            <g
              key={mId}
              data-muscle={mId}
              onClick={() => onSelectMuscle(mId, null)}
              style={{ cursor: 'pointer' }}
            >
              <g clipPath={`url(#${clipPrefix}_${mId})`}>
                {def.columns.map((col, idx) => {
                  const zoneStr = subGeom.zones[col.key] ?? '';
                  const primitives = parseSvgZonePrimitives(zoneStr);
                  const compData = compMap ? compMap[col.key] : null;
                  const st = evaluateCompartmentState(compData, sourceMode);
                  const fill = getSubregionFill(
                    st.isWorked,
                    st.isPartial,
                    st.isPlanned
                  );
                  const isSubSelected =
                    isSelected && selectedSubKey === col.key;

                  return (
                    <g
                      key={col.key}
                      data-subregion={`${mId}:${col.key}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectMuscle(mId, col.key);
                      }}
                    >
                      <title>{`[${idx + 1}] ${def.title} - ${col.label}`}</title>
                      {primitives.map((prim, pIdx) =>
                        prim.kind === 'rect' ? (
                          <rect
                            key={pIdx}
                            x={prim.x}
                            y={prim.y}
                            width={prim.width}
                            height={prim.height}
                            fill={fill}
                            fillOpacity={isSubSelected ? 0.96 : 0.84}
                          />
                        ) : (
                          <path
                            key={pIdx}
                            d={prim.d}
                            fill={fill}
                            fillOpacity={isSubSelected ? 0.96 : 0.84}
                          />
                        )
                      )}
                    </g>
                  );
                })}

                <path
                  d={subGeom.dividers}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={isSelected ? 4.0 : 3.0}
                  strokeLinecap="round"
                  opacity="0.75"
                  pointerEvents="none"
                />
                <path
                  d={subGeom.dividers}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={isSelected ? 2.6 : 1.6}
                  strokeDasharray={isSelected ? undefined : '4,3'}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              </g>

              <path
                d={d}
                fill="none"
                stroke={isSelected ? '#F8FAFC' : '#1E293B'}
                strokeWidth={isSelected ? 3.2 : 1.6}
                pointerEvents="none"
              />
            </g>
          );
        })}

        {selectedMuscleId && ANATOMY_SUBREGION_SVG_GEOM[selectedMuscleId]
          ? ANATOMY_SUBREGION_SVG_GEOM[selectedMuscleId].pins.map((pin) => {
              const mObj = muscleMap.get(selectedMuscleId);
              const compMap = mObj
                ? computeMuscleCompartmentMap(mObj, sourceMode, catalog)
                : null;
              const st = evaluateCompartmentState(
                compMap ? compMap[pin.key] : null,
                sourceMode
              );
              const badgeFill = st.isWorked
                ? '#15803D'
                : st.isPartial || st.isPlanned
                  ? '#B45309'
                  : '#B91C1C';
              return (
                <g
                  key={pin.key}
                  transform={`translate(${pin.x}, ${pin.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectMuscle(selectedMuscleId, pin.key);
                  }}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="16"
                    fill="#FFFFFF"
                    stroke={badgeFill}
                    strokeWidth="3"
                  />
                  <circle cx="0" cy="0" r="12.5" fill={badgeFill} />
                  <text
                    x="0"
                    y="5"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="14"
                    fontWeight="800"
                  >
                    {pin.num}
                  </text>
                </g>
              );
            })
          : null}
      </svg>
    </div>
  );
}
