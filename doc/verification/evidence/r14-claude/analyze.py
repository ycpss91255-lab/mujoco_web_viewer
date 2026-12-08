import json, subprocess, sys, re
probe, vid, windows = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ''
P = json.load(open(probe))
start, secs = P['startWall'], P['seconds']
wins = [('all', 0, secs)]
if windows:
    for w in windows.split(','):
        n, a, b = w.split(':'); wins.append((n, float(a), float(b)))
def ff(args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', vid] + args, capture_output=True, text=True).stderr + subprocess.run(['true']).__repr__()
md5 = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', vid, '-f', 'framemd5', '-'], capture_output=True, text=True).stdout
fr = [l.split(',') for l in md5.splitlines() if l and not l.startswith('#')]
enc = []
prev = None
for f in fr:
    pts = int(f[2]) / 60.0 if False else None
for i, f in enumerate(fr):
    h = f[-1].strip(); enc.append((i / 60.0, h != prev and prev is not None)); prev = h
mp = subprocess.run(['ffmpeg', '-i', vid, '-vf', 'mpdecimate,showinfo', '-f', 'null', '-'], capture_output=True, text=True).stderr
kept = [float(m) for m in re.findall(r'pts_time:([0-9.]+)', mp)]
probe_info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=avg_frame_rate,r_frame_rate,nb_frames,duration', '-of', 'default=nw=1', vid], capture_output=True, text=True).stdout.split()
raf = [(r['wall'] - start) / 1000, r] if False else None
R = [((r['wall'] - start) / 1000, r) for r in P['raf']]
Wm = [((m['wall'] - start) / 1000, m) for m in P['ws']]
out = {'gl': P['gl'], 'ffprobe': probe_info, 'video_frames': len(fr), 'windows': []}
for n, a, b in wins:
    d = b - a
    rr = [r for t, r in R if a <= t < b]
    distinct = 0; diffs = []
    for i in range(1, len(rr)):
        if rr[i]['h'] != rr[i-1]['h']: distinct += 1; diffs.append(rr[i]['diff'])
    ww = [m for t, m in Wm if a <= t < b]
    ee = [c for t, c in enc if a <= t < b]
    kk = [t for t in kept if a <= t < b]
    out['windows'].append({'window': n, 'from_s': a, 'to_s': b,
        'raf_per_s': round(len(rr) / d, 1), 'distinct_canvas_per_s': round(distinct / d, 1),
        'mean_abs_rgb_diff_per_px_on_change': round(sum(diffs) / len(diffs), 4) if diffs else 0,
        'mean_changed_px_on_change': round(sum(r['changed'] for r in rr[1:] if r['changed']) / max(1, distinct), 0),
        'ws_msgs_per_s': round(len(ww) / d, 1), 'ws_state_changes_per_s': round(sum(m['changed'] for m in ww) / d, 1),
        'encoded_exact_distinct_per_s': round(sum(ee) / d, 1), 'mpdecimate_kept_per_s': round(len(kk) / d, 1)})
print(json.dumps(out, indent=1))
