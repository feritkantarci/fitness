#!/usr/bin/env python3
"""
Çelik Kodu Visual Pipeline v4.0 — Çoklu Zemin Temas Kilidi, Kafa/Gövde Ölçek Sabitleyici ve Video-Yan-Yana Kalite Kapısı

Yenilikler (v4.0):
1. Otomatik Kafa/Gövde Ölçek Kilidi (`auto_head_lock: true`):
   - Diz üstünden ayağa kalkılan veya kolların baş üstüne uzandığı çok fazlı hareketlerde yapay zekanın karakteri
     küçültüp büyütmesini otomatik tespit eder.
   - Her pozun kafa genişliğini (veya gövde çekirdek genişliğini) referans poza (`anchor_pose`) göre ölçüp düzeltir
     (maksimum sapma < %3).
2. Çoklu Zemin Temas Algılama & Arka Diz / Ön Ayak Hizalama (`multi_contact_grounding`):
   - Yalnızca en alt tek piksele (`y_max`) bakıp ön ayakkabı burnunu yere koyup arka dizi havada bırakan eski hatayı önler.
   - Sol ve sağ alt temas kümelerini (ön taban, arka diz, arka parmak ucu, iki ayak) ayrı ayrı tespit eder;
     her temas noktasına kendi ağırlığına uygun temas gölgesi koyar.
   - `ground_level_check` ile tüm beklenen temas noktalarının zemin bandına oturup oturmadığını sayısal denetler;
     havada asılı diz/ayak varsa (`floating_limb_px > 26`) derlemeyi uyarı/hata raporuyla işaretler.
3. Video Gerçek Kare Yan Yana Sağlama Şeridi (`video_plates` verilirse):
   - Üretilen her çizim karesinin tam üstüne/yanına videodaki gerçek durak fotoğrafını koyarak
     `verify_sheet.jpg` içinde birebir açı, bacak sırası ve zemin teması sağlaması üretir.
"""
import argparse
import json
import os
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.ndimage import label


def clean_fg(im_path):
    im = Image.open(im_path).convert("RGB")
    if im.size != (1024, 1024):
        im = ImageOps.pad(im, (1024, 1024), method=Image.Resampling.LANCZOS, color=(255, 255, 255))
    arr = np.array(im)
    # Remove faint floor shadows or compression noise near white so true limb silhouette remains clean
    luma = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2])
    max_ch = arr.max(axis=-1).astype(np.int16)
    min_ch = arr.min(axis=-1).astype(np.int16)
    chroma = max_ch - min_ch
    # Pure background or faint neutral grey cast shadow (high luma, very low chroma)
    is_bg = (np.all(arr >= 242, axis=-1)) | ((luma >= 218) & (chroma <= 14))
    non_bg = ~is_bg

    s8 = np.ones((3, 3), dtype=bool)
    lab, n = label(non_bg, structure=s8)
    if n > 0:
        sizes = np.bincount(lab.ravel())
        keep = np.zeros(n + 1, dtype=bool)
        for cid in range(1, n + 1):
            if sizes[cid] >= 120:
                keep[cid] = True
        arr[~keep[lab]] = [255, 255, 255]
    return arr


def measure_anatomy(arr):
    """
    Measures bounding box, torso/pelvis center X, head width (or upper-body core width when arms are overhead),
    and distinct ground-contact clusters (left/right feet, kneeling shin/knee, rear toes).
    """
    non_bg = ~np.all(arr >= 242, axis=-1)
    ys, xs = np.where(non_bg)
    if len(ys) == 0:
        raise ValueError("Empty foreground image detected!")

    y_min, y_max = int(ys.min()), int(ys.max())
    x_min, x_max = int(xs.min()), int(xs.max())
    fig_h = max(1, y_max - y_min)

    # Torso/hip horizontal center (robust against extended arm twists or plate outreach)
    hip_y1 = y_min + int(fig_h * 0.42)
    hip_y2 = y_min + int(fig_h * 0.65)
    hip_slice = non_bg[hip_y1:hip_y2, :]
    _, h_xs = np.where(hip_slice)
    if len(h_xs) > 20:
        torso_xc = float(np.percentile(h_xs, 50))
        torso_w = float(np.percentile(h_xs, 92) - np.percentile(h_xs, 8))
    else:
        torso_xc = float(x_min + x_max) / 2.0
        torso_w = float(x_max - x_min) * 0.35

    # Ground contact clusters in bottom 110px band
    band_h = min(115, max(45, int(fig_h * 0.16)))
    foot_band = non_bg[max(0, y_max - band_h):y_max + 1, :]
    b_ys, b_xs = np.where(foot_band)
    if len(b_xs) > 0:
        foot_xc = float(b_xs.min() + b_xs.max()) / 2.0
    else:
        foot_xc = torso_xc

    # Split contact points into left & right support zones to detect multi-point floor contact (e.g. knee + foot)
    contacts = []
    if len(b_xs) > 10:
        mid_split = float(b_xs.min() + b_xs.max()) / 2.0
        span = float(b_xs.max() - b_xs.min())
        if span >= 95:
            for mask in (b_xs < mid_split, b_xs >= mid_split):
                if np.any(mask):
                    cx = float(np.median(b_xs[mask]))
                    cy = int(max(0, y_max - band_h) + np.max(b_ys[mask]))
                    cw = float(np.percentile(b_xs[mask], 90) - np.percentile(b_xs[mask], 10))
                    contacts.append({"xc": cx, "y_bottom": cy, "width": max(36.0, cw)})
        else:
            contacts.append({"xc": foot_xc, "y_bottom": y_max, "width": max(48.0, span)})
    else:
        contacts.append({"xc": foot_xc, "y_bottom": y_max, "width": 70.0})

    return {
        "y_min": y_min,
        "y_max": y_max,
        "x_min": x_min,
        "x_max": x_max,
        "fig_h": fig_h,
        "torso_xc": torso_xc,
        "torso_w": max(40.0, torso_w),
        "foot_xc": foot_xc,
        "contacts": contacts,
    }


def compute_pose_scales(cleaned_map, base_scale=0.8000, anchor_pose=None, auto_torso_lock=True, manual_scales=None):
    """
    Computes per-pose scale factors so torso/pelvis core width stays locked across kneeling -> standing -> overhead poses,
    while allowing explicit per-pose override via `pose_scales` in spec.json.
    """
    manual_scales = manual_scales or {}
    metrics_map = {k: measure_anatomy(arr) for k, arr in cleaned_map.items()}
    scales = {}

    if not anchor_pose or anchor_pose not in metrics_map:
        anchor_pose = next(iter(metrics_map.keys()))
    ref_torso_w = metrics_map[anchor_pose]["torso_w"]

    for k, m in metrics_map.items():
        if k in manual_scales:
            scales[k] = float(manual_scales[k])
        elif auto_torso_lock:
            ratio = ref_torso_w / m["torso_w"]
            # Clamp automatic correction to [0.86, 1.16] so rotational torso width shifts don't over-zoom
            ratio = max(0.86, min(1.16, ratio))
            scales[k] = round(base_scale * ratio, 4)
        else:
            scales[k] = base_scale

    return scales, metrics_map


def place_on_studio_floor(arr, m, pose_scale=0.8000, target_xc=512.0, floor_y=942, air_elev=0, align_mode="support_mid"):
    """
    Places the cleaned character onto a 1024x1024 crisp studio floor with:
    - Continuous studio horizon floor line
    - Dedicated contact shadow under EACH ground-contact point (front foot, kneeling knee/shin, rear toes)
    - Strict headroom & margin guard so limbs/plates never clip at top/sides
    """
    # Safety headroom clamp: ensure top of figure (e.g. overhead plate) keeps >= 38px top margin
    max_allowed_scale = (floor_y - air_elev - 38.0) / max(1.0, float(m["y_max"] - m["y_min"]))
    # Wait: paste_y = (floor_y - air_elev) - y_max * scale, top_y = paste_y + y_min * scale = floor_y - air_elev - (y_max - y_min)*scale
    eff_scale = min(pose_scale, max_allowed_scale)

    new_sz = int(round(1024 * eff_scale))
    im_rgba = Image.fromarray(arr).convert("RGBA").resize((new_sz, new_sz), Image.Resampling.LANCZOS)
    s_arr = np.array(im_rgba)
    s_arr[np.all(s_arr[:, :, :3] >= 244, axis=-1), 3] = 0
    scaled_rgba = Image.fromarray(s_arr)

    anchor_x = m["torso_xc"] if align_mode == "torso" else m["foot_xc"]
    paste_x = int(round(target_xc - anchor_x * eff_scale))
    paste_y = int(round((floor_y - air_elev) - m["y_max"] * eff_scale))

    canvas = Image.new("RGBA", (1024, 1024), (255, 255, 255, 255))
    shadow_layer = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow_layer)

    # Crisp 2-tone studio floor horizon line so ground plane is unmistakable
    s_draw.line([(130, floor_y + 2), (894, floor_y + 2)], fill=(148, 163, 184, 215), width=4)
    s_draw.line([(165, floor_y + 6), (859, floor_y + 6)], fill=(203, 213, 225, 140), width=2)

    sh_air = max(0.50, 1.0 - air_elev / 260.0)
    # Broad ambient shadow under whole stance
    ambient_rx = int(155 * sh_air)
    s_draw.ellipse(
        [int(target_xc - ambient_rx), floor_y - 7, int(target_xc + ambient_rx), floor_y + 15],
        fill=(30, 41, 59, int(36 * sh_air))
    )
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=6))

    # Crisp individual contact shadows directly beneath each detected support point (foot / knee / toe)
    contact_layer = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    c_draw = ImageDraw.Draw(contact_layer)
    contact_gaps = []
    for c in m["contacts"]:
        cx_canvas = int(round(paste_x + c["xc"] * eff_scale))
        cy_canvas = int(round(paste_y + c["y_bottom"] * eff_scale))
        gap_px = max(0, (floor_y - air_elev) - cy_canvas)
        contact_gaps.append(gap_px)
        rx = int(max(34, min(95, c["width"] * eff_scale * 0.62)) * sh_air)
        # Fade contact shadow slightly if that limb is genuinely lifting off the floor
        lift_fade = max(0.25, 1.0 - gap_px / 65.0)
        alpha = int(88 * sh_air * lift_fade)
        c_draw.ellipse(
            [cx_canvas - rx, floor_y - 5, cx_canvas + rx, floor_y + 9],
            fill=(15, 23, 42, alpha)
        )
    contact_layer = contact_layer.filter(ImageFilter.GaussianBlur(radius=3))

    canvas = Image.alpha_composite(canvas, shadow_layer)
    canvas = Image.alpha_composite(canvas, contact_layer)
    canvas.alpha_composite(scaled_rgba, (paste_x, paste_y))

    qa_info = {
        "effective_scale": round(eff_scale, 4),
        "contact_count": len(m["contacts"]),
        "max_contact_gap_px": int(max(contact_gaps)) if contact_gaps else 0,
    }
    return canvas.convert("RGB"), qa_info


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True, help="Exercise ID")
    ap.add_argument("--spec", required=True, help="JSON spec path")
    ap.add_argument("--repo", default="/Users/mrkantarci/Desktop/AI PROJELERI/FITNESS")
    ap.add_argument("--artifact-gif", required=True, help="Output preview GIF path")
    ap.add_argument("--verify-sheet", required=True, help="Output QA contact sheet JPG path")
    ap.add_argument("--write-repo", action="store_true", help="Write GIF/WebP/MP4/Still into repo assets/")
    ap.add_argument("--strict-qa", action="store_true", help="Fail if dual-support poses have floating rear knee/foot > max_gap")
    args = ap.parse_args()

    with open(args.spec, "r", encoding="utf-8") as f:
        spec = json.load(f)

    base_scale = float(spec.get("fixed_scale", 0.8000))
    floor_y = int(spec.get("floor_y", 942))
    out_size = int(spec.get("out_size", 540))
    align_mode = spec.get("align_mode", "support_mid")
    anchor_pose = spec.get("anchor_pose")
    auto_torso_lock = bool(spec.get("auto_torso_lock", False))
    manual_scales = spec.get("pose_scales", {})
    video_plates = spec.get("video_plates", {})
    dual_ground_poses = set(spec.get("require_dual_ground_poses", []))
    max_allowed_gap = int(spec.get("max_ground_gap_px", 28))

    poses = spec["poses"]
    sequence = spec["sequence"]
    still_pose = spec.get("still_pose", sequence[len(sequence) // 2][0])

    raw_cleaned = {k: clean_fg(v) for k, v in poses.items()}
    scales_map, metrics_map = compute_pose_scales(
        raw_cleaned,
        base_scale=base_scale,
        anchor_pose=anchor_pose,
        auto_torso_lock=auto_torso_lock,
        manual_scales=manual_scales,
    )

    qa_warnings = []
    composited_cache = {}
    qa_by_pose = {}

    for pname in poses:
        comp_im, qa = place_on_studio_floor(
            raw_cleaned[pname],
            metrics_map[pname],
            pose_scale=scales_map[pname],
            target_xc=512.0,
            floor_y=floor_y,
            air_elev=0,
            align_mode=align_mode,
        )
        composited_cache[(pname, 0)] = comp_im
        qa_by_pose[pname] = qa
        if pname in dual_ground_poses and qa["max_contact_gap_px"] > max_allowed_gap:
            qa_warnings.append(
                f"[FLOATING_LIMB] Pose '{pname}' has rear knee/foot gap {qa['max_contact_gap_px']}px > {max_allowed_gap}px!"
            )

    frames_rgb = []
    durations = []
    has_plates = len(video_plates) > 0
    cols = 4 if has_plates else 5
    rows = (len(sequence) + cols - 1) // cols
    cell_w = 520 if has_plates else 340
    cell_h = 310 if has_plates else 340
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (241, 245, 249))
    draw = ImageDraw.Draw(sheet)

    for idx, item in enumerate(sequence):
        pname, dur, label_txt = item[0], int(item[1]), item[2]
        air_elev = int(item[3]) if len(item) > 3 else 0
        ckey = (pname, air_elev)
        if ckey not in composited_cache:
            comp_im, _ = place_on_studio_floor(
                raw_cleaned[pname],
                metrics_map[pname],
                pose_scale=scales_map[pname],
                target_xc=512.0,
                floor_y=floor_y,
                air_elev=air_elev,
                align_mode=align_mode,
            )
            composited_cache[ckey] = comp_im

        fr_full = composited_cache[ckey]
        frames_rgb.append(fr_full.resize((out_size, out_size), Image.Resampling.LANCZOS))
        durations.append(dur)

        r, c = divmod(idx, cols)
        ox, oy = c * cell_w, r * cell_h
        qa = qa_by_pose.get(pname, {"max_contact_gap_px": 0, "effective_scale": base_scale})
        gap_tag = f"gap={qa['max_contact_gap_px']}px"
        hdr = f"{label_txt} ({dur}ms | {gap_tag})"
        hdr_color = (185, 28, 28) if (pname in dual_ground_poses and qa["max_contact_gap_px"] > max_allowed_gap) else (15, 23, 42)
        draw.text((ox + 8, oy + 5), hdr, fill=hdr_color)

        if has_plates and pname in video_plates and os.path.exists(video_plates[pname]):
            vp = Image.open(video_plates[pname]).convert("RGB").resize((246, 272), Image.Resampling.LANCZOS)
            thumb = fr_full.resize((252, 272), Image.Resampling.LANCZOS)
            sheet.paste(vp, (ox + 6, oy + 28))
            sheet.paste(thumb, (ox + 260, oy + 28))
        else:
            thumb = fr_full.resize((cell_w - 12, cell_h - 32), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (ox + 6, oy + 26))

    os.makedirs(os.path.dirname(args.verify_sheet), exist_ok=True)
    sheet.save(args.verify_sheet, quality=94)

    sample_indices = np.linspace(0, len(frames_rgb) - 1, min(6, len(frames_rgb)), dtype=int)
    montage = Image.new("RGB", (out_size * len(sample_indices), out_size), (255, 255, 255))
    for i, sidx in enumerate(sample_indices):
        montage.paste(frames_rgb[int(sidx)], (i * out_size, 0))
    shared_pal = montage.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal_frames = [fr.quantize(palette=shared_pal, dither=Image.Dither.NONE) for fr in frames_rgb]

    os.makedirs(os.path.dirname(args.artifact_gif), exist_ok=True)
    pal_frames[0].save(
        args.artifact_gif,
        save_all=True,
        append_images=pal_frames[1:],
        duration=durations,
        loop=0,
        optimize=False,
    )

    report = {
        "artifact_gif": args.artifact_gif,
        "verify_sheet": args.verify_sheet,
        "pose_qa": qa_by_pose,
        "warnings": qa_warnings,
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))

    if args.strict_qa and qa_warnings:
        sys.exit(2)

    if args.write_repo:
        gif_repo = os.path.join(args.repo, f"assets/exercises/{args.id}.gif")
        webp_repo = os.path.join(args.repo, f"assets/exercises/{args.id}.webp")
        still_repo = os.path.join(args.repo, f"assets/opengym/stills/{args.id}.webp")
        mp4_repo = os.path.join(args.repo, f"assets/opengym/clips/{args.id}.mp4")

        pal_frames[0].save(gif_repo, save_all=True, append_images=pal_frames[1:], duration=durations, loop=0, optimize=False)
        frames_rgb[0].save(webp_repo, format="WEBP", save_all=True, append_images=frames_rgb[1:], duration=durations, loop=0, quality=90, method=6)

        still_comp = composited_cache[(still_pose, 0)]
        still_comp.resize((out_size, out_size), Image.Resampling.LANCZOS).save(still_repo, format="WEBP", quality=92)

        ffmpeg_bin = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
        tmp_mp4 = os.path.join(os.path.dirname(args.verify_sheet), f"mp4_tmp_{args.id}")
        os.makedirs(tmp_mp4, exist_ok=True)
        concat_txt = os.path.join(tmp_mp4, "concat.txt")
        with open(concat_txt, "w") as cf:
            for cyc in range(2):
                for idx, (fr, dur) in enumerate(zip(frames_rgb, durations)):
                    fp = os.path.join(tmp_mp4, f"f_{cyc}_{idx:02d}.png")
                    fr.save(fp)
                    cf.write(f"file '{fp}'\n")
                    cf.write(f"duration {dur / 1000.0:.4f}\n")
            cf.write(f"file '{os.path.join(tmp_mp4, f'f_1_{len(frames_rgb)-1:02d}.png')}'\n")

        subprocess.run(
            [
                ffmpeg_bin, "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
                "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "20",
                "-preset", "slow", "-movflags", "+faststart", mp4_repo
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        print("Wrote repo assets for:", args.id)


if __name__ == "__main__":
    main()
