# PROTOTYPE. Turns out/*.events.json (local only) into replay.json: titles and timings, no Skill text.
import json
r={}
for s in("tdd","shadcn"):
  ev=json.load(open(f"out/{s}.events.json"));acc="";cum=[]
  c=[x["e"]["structured_output"] for x in ev if x["e"]["type"]=="result"][0]
  for x in ev:
    d=x["e"].get("event",{}).get("delta",{}) if x["e"]["type"]=="stream_event" else {}
    if d.get("type")=="input_json_delta": acc+=d["partial_json"];cum.append((len(acc),x["t"]))
  def at(pos): return next(t for n,t in cum if n>pos)
  steps=[];pos=acc.index('"rules"')
  steps.append(dict(t=cum[0][1],kind="course",title=c["title"]))
  for q in c["rules"]:
    pos=acc.index(json.dumps(q["id"]),pos);steps.append(dict(t=at(pos),kind="rule"))
  pos=acc.index('"modules"',pos)
  for m in c["modules"]:
    pos=acc.index(json.dumps(m["title"],ensure_ascii=False),pos);steps.append(dict(t=at(pos),kind="module",title=m["title"]))
    for l in m["lessons"]:
      pos=acc.index('"title"',pos+1);pos=acc.index(json.dumps(l["title"],ensure_ascii=False),pos-20);steps.append(dict(t=at(pos),kind="lesson",title=l["title"]))
  steps.append(dict(t=ev[-1]["t"],kind="end"))
  r[s]=steps;print(s,len(steps),[(x["t"],x.get("title")) for x in steps if x["kind"]!="rule"][:5])
json.dump(r,open("replay.json","w"),indent=1,ensure_ascii=False)
