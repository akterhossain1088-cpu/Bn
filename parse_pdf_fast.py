import zlib
import re

filename = "public/assets/aistudio/_______________________-_________________________07f3bf7c.pdf"
with open(filename, "rb") as f:
    data = f.read()

pos = 0
streams = []
while True:
    s_idx = data.find(b"stream", pos)
    if s_idx == -1:
        break
    data_start = s_idx + 6
    if data[data_start:data_start+2] == b"\r\n":
        data_start += 2
    elif data[data_start:data_start+1] in (b"\n", b"\r"):
        data_start += 1
    
    e_idx = data.find(b"endstream", data_start)
    if e_idx == -1:
        break
    data_end = e_idx
    if data[data_end-2:data_end] == b"\r\n":
        data_end -= 2
    elif data[data_end-1:data_end] in (b"\n", b"\r"):
        data_end -= 1
    
    raw = data[data_start:data_end]
    try:
        decompressed = zlib.decompress(raw)
        streams.append(decompressed)
    except Exception:
        try:
            decompressed = zlib.decompress(raw, -15)
            streams.append(decompressed)
        except Exception:
            pass
    pos = e_idx + 9

print(f"Extracted {len(streams)} decompressed streams.")

c2u = {}
for s in streams:
    s_str = s.decode("latin1", errors="ignore")
    if "beginbfchar" in s_str or "beginbfrange" in s_str:
        for m in re.finditer(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>", s_str):
            src = int(m.group(1), 16)
            dst_hex = m.group(2)
            try:
                dst = bytes.fromhex(dst_hex).decode("utf-16be")
                c2u[src] = dst
            except Exception:
                pass
        for m in re.finditer(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>", s_str):
            start = int(m.group(1), 16)
            end = int(m.group(2), 16)
            dst_start = int(m.group(3), 16)
            for code in range(start, end + 1):
                try:
                    c2u[code] = chr(dst_start + (code - start))
                except Exception:
                    pass

print(f"Loaded {len(c2u)} CMap mappings.")

text_lines = []
hex_token_re = re.compile(r"<([0-9a-fA-F]+)>")

for s in streams:
    s_str = s.decode("latin1", errors="ignore")
    if "BT" in s_str and "ET" in s_str:
        for line in s_str.split("\n"):
            if "Tj" in line or "TJ" in line:
                out = ""
                for hm in hex_token_re.finditer(line):
                    h = hm.group(1)
                    for j in range(0, len(h), 4):
                        code = int(h[j:j+4], 16)
                        out += c2u.get(code, "")
                for pm in re.finditer(r"\((.*?)\)", line):
                    out += pm.group(1)
                out = out.strip()
                if out:
                    text_lines.append(out)

with open("pdf_lines.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(text_lines))

print(f"Total lines: {len(text_lines)}")
for l in text_lines[:60]:
    print(l)
