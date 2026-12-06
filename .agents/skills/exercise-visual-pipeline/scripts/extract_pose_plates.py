#!/usr/bin/env python3
"""
extract_pose_plates.py — Videodaki Gerçek Egzersiz Duraklarını 1024x1024 Birebir İskelet Şablonuna Dönüştürücü

Kullanım:
  1) Videonun belirli zaman aralığından otomatik zaman damgalı inceleme şeridi (3-4 fps) üretmek:
     python3 .agents/skills/exercise-visual-pipeline/scripts/extract_pose_plates.py \
       --video /tmp/reel.mp4 --scan-start 0.0 --scan-end 6.0 --fps 4 \
       --out-dir /path/to/scratch/scan_h1

  2) Seçilen tam saniyelerdeki gerçek sporcu duruşlarını 1024x1024 kare referans plakalara (pose plates) kesmek:
     python3 .agents/skills/exercise-visual-pipeline/scripts/extract_pose_plates.py \
       --video /tmp/reel.mp4 \
       --timestamps "P1_start=0.45,P2_step=1.10,P3_rack=1.55,P4_press=2.05,P5_lock=2.50" \
       --crop-box "0.10,0.14,0.90,0.88" \
       --out-dir /path/to/scratch/plates_h1
"""
import argparse
import json
import os
import subprocess
from PIL import Image, ImageDraw, ImageOps


def get_ffmpeg():
    for p in ("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "ffmpeg"):
        if p == "ffmpeg" or os.path.exists(p):
            return p
    return "ffmpeg"


def extract_frame_at(video_path, ts, out_png):
    cmd = [
        get_ffmpeg(), "-y", "-ss", f"{ts:.3f}", "-i", video_path,
        "-frames:v", "1", "-q:v", "2", out_png
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def make_square_pose_plate(im_path, out_path, crop_box=None, pad_ratio=0.10):
    """
    Crops out Instagram/TikTok UI overlays via normalized crop_box (x1,y1,x2,y2 in 0..1),
    enhances local contrast slightly so joints/floor contact are crystal clear,
    and pads onto a clean 1024x1024 neutral canvas with a visible floor-reference guide.
    """
    im = Image.open(im_path).convert("RGB")
    w, h = im.size
    if crop_box:
        x1, y1, x2, y2 = crop_box
        im = im.crop((int(w * x1), int(h * y1), int(w * x2), int(h * y2)))

    im = ImageOps.autocontrast(im, cutoff=0.5)
    cw, ch = im.size
    usable = int(round(1024 * (1.0 - 2.0 * pad_ratio)))
    scale = min(usable / float(cw), usable / float(ch))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)

    plate = Image.new("RGB", (1024, 1024), (255, 255, 255))
    px = (1024 - nw) // 2
    py = (1024 - nh) // 2
    plate.paste(resized, (px, py))
    plate.save(out_path, quality=95)
    return out_path


def run_dense_scan(video_path, start_s, end_s, fps, out_dir, crop_box=None):
    os.makedirs(out_dir, exist_ok=True)
    frames_dir = os.path.join(out_dir, "scan_frames")
    os.makedirs(frames_dir, exist_ok=True)

    dur = max(0.2, end_s - start_s)
    n_frames = max(2, int(round(dur * fps)) + 1)
    timestamps = [start_s + i * (dur / (n_frames - 1)) for i in range(n_frames)]

    thumbs = []
    for idx, ts in enumerate(timestamps):
        raw_p = os.path.join(frames_dir, f"scan_{idx:03d}_{ts:.2f}s.jpg")
        extract_frame_at(video_path, ts, raw_p)
        im = Image.open(raw_p).convert("RGB")
        if crop_box:
            w, h = im.size
            im = im.crop((int(w * crop_box[0]), int(h * crop_box[1]), int(w * crop_box[2]), int(h * crop_box[3])))
        thumbs.append((ts, raw_p, im))

    cols = 5
    rows = (len(thumbs) + cols - 1) // cols
    tw, th = 280, 360
    sheet = Image.new("RGB", (cols * tw, rows * (th + 28)), (241, 245, 249))
    draw = ImageDraw.Draw(sheet)

    for idx, (ts, _, im) in enumerate(thumbs):
        r, c = divmod(idx, cols)
        im_fit = ImageOps.contain(im, (tw - 10, th - 10), Image.Resampling.LANCZOS)
        ox = c * tw + (tw - im_fit.width) // 2
        oy = r * (th + 28) + 24 + (th - im_fit.height) // 2
        sheet.paste(im_fit, (ox, oy))
        draw.text((c * tw + 8, r * (th + 28) + 5), f"#{idx:02d}  t={ts:.2f}s", fill=(15, 23, 42))

    sheet_path = os.path.join(out_dir, "dense_scan_contact_sheet.jpg")
    sheet.save(sheet_path, quality=92)
    print(json.dumps({"scan_sheet": sheet_path, "frame_count": len(thumbs)}, indent=2))


def run_plate_extraction(video_path, ts_spec, out_dir, crop_box=None):
    os.makedirs(out_dir, exist_ok=True)
    items = []
    for part in ts_spec.split(","):
        part = part.strip()
        if not part:
            continue
        name, val = part.split("=")
        items.append((name.strip(), float(val.strip())))

    manifest = {}
    cols = min(5, max(1, len(items)))
    rows = (len(items) + cols - 1) // cols
    cell = 320
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 26)), (241, 245, 249))
    draw = ImageDraw.Draw(sheet)

    for idx, (name, ts) in enumerate(items):
        raw_p = os.path.join(out_dir, f"_raw_{idx:02d}_{name}.jpg")
        plate_p = os.path.join(out_dir, f"plate_{idx:02d}_{name}.jpg")
        extract_frame_at(video_path, ts, raw_p)
        make_square_pose_plate(raw_p, plate_p, crop_box=crop_box)
        manifest[name] = {"timestamp": ts, "plate_path": os.path.abspath(plate_p)}

        r, c = divmod(idx, cols)
        im = Image.open(plate_p).resize((cell - 10, cell - 10), Image.Resampling.LANCZOS)
        sheet.paste(im, (c * cell + 5, r * (cell + 26) + 22))
        draw.text((c * cell + 8, r * (cell + 26) + 4), f"{name} ({ts:.2f}s)", fill=(15, 23, 42))

    sheet_path = os.path.join(out_dir, "pose_plates_sheet.jpg")
    sheet.save(sheet_path, quality=93)
    manifest_path = os.path.join(out_dir, "pose_plates.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(json.dumps({"plates_sheet": sheet_path, "manifest": manifest_path, "poses": manifest}, indent=2))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", required=True, help="Input video file path")
    ap.add_argument("--out-dir", required=True, help="Output directory for scan or pose plates")
    ap.add_argument("--scan-start", type=float, default=None)
    ap.add_argument("--scan-end", type=float, default=None)
    ap.add_argument("--fps", type=float, default=4.0)
    ap.add_argument("--timestamps", type=str, default=None, help="Comma-separated PoseName=sec pairs")
    ap.add_argument("--crop-box", type=str, default=None, help="Normalized x1,y1,x2,y2 (0..1) to strip text/UI")
    args = ap.parse_args()

    crop_box = None
    if args.crop_box:
        crop_box = [float(x.strip()) for x in args.crop_box.split(",")]
        assert len(crop_box) == 4, "--crop-box must have 4 floats: x1,y1,x2,y2"

    if args.timestamps:
        run_plate_extraction(args.video, args.timestamps, args.out_dir, crop_box=crop_box)
    elif args.scan_start is not None and args.scan_end is not None:
        run_dense_scan(args.video, args.scan_start, args.scan_end, args.fps, args.out_dir, crop_box=crop_box)
    else:
        raise SystemExit("Specify either (--scan-start & --scan-end) OR --timestamps")


if __name__ == "__main__":
    main()
