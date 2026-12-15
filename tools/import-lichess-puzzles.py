#!/usr/bin/env python3
"""Build a compact, stratified, reproducible bank from the official CC0 CSV export."""
import csv, json, random, re, sys, collections
from pathlib import Path
CATEGORIES={
 'realDefense':('defensiveMove',), 'realSaveDraw':('defensiveMove','equality'),
 'realSkewer':('skewer',), 'realDeflection':('deflection',),
 'realIntermezzo':('intermezzo',), 'realXRay':('xRayAttack',),
 'realDoubleCheck':('doubleCheck',), 'realInterference':('interference',),
 'realAttraction':('attraction',), 'realClearance':('clearance',),
 'realCaptureDefender':('capturingDefender',), 'realMate':('mate',),
 'realEndgame':('endgame',), 'realUnderpromotion':('underPromotion',),
 'realZugzwang':('zugzwang',), 'realQuiet':('quietMove',),
}
# Lichess tags use capturingDefender, xRayAttack, underPromotion.
LIMIT=75
rng=random.Random(980)
seen=collections.Counter()
buckets=collections.defaultdict(list)
processed=0
for row in csv.DictReader(sys.stdin):
    processed+=1
    try:
        rating=int(row['Rating']); popular=int(row['Popularity']); plays=int(row['NbPlays'])
        line=row['Moves'].split(); themes=set(row['Themes'].split())
        fen=row['FEN']; ident=row['PuzzleId']
    except (ValueError, KeyError): continue
    if not (400<=rating<=2200 and popular>=70 and plays>=20 and 2<=len(line)<=8 and len(line)%2==0): continue
    if not all(re.fullmatch(r'[a-h][1-8][a-h][1-8][qrbn]?',m) for m in line): continue
    cats=[c for c,tags in CATEGORIES.items() if all(t in themes for t in tags)]
    if not cats: continue
    band=1 if rating<=1050 else 2 if rating<=1500 else 3
    n=len(re.findall(r'[prnbqk]',fen.split()[0],re.I))
    density='sparse' if n<=10 else 'medium' if n<=21 else 'dense'
    entry=[ident,fen,' '.join(line),rating,sorted(themes),row['GameUrl']]
    for cat in cats:
        key=(cat,band,density);seen[key]+=1;pool=buckets[key]
        if len(pool)<LIMIT:pool.append(entry)
        else:
            i=rng.randrange(seen[key])
            if i<LIMIT:pool[i]=entry
# Deduplicate across buckets. Each row retains all original tags for filtering.
unique={e[0]:e for pool in buckets.values() for e in pool}
if processed<100000 or len(unique)<1000: raise SystemExit(f'Incomplete import: {processed} rows, {len(unique)} puzzles')
out=Path(sys.argv[1] if len(sys.argv)>1 else 'tactics/real-bank.raw.json')
out.write_text(json.dumps(list(unique.values()),separators=(',',':'),ensure_ascii=False)+'\n')
print(f'Imported {len(unique)} unique puzzles from {processed} rows')
for cat in CATEGORIES:print(cat,sum(len(v) for k,v in buckets.items() if k[0]==cat))
