"""Builds data/germany/ba-benchmark.json from the StepStone-vs-BA comparison workbook.
Usage:  python scripts/build-ba-benchmark.py StepStone_vs_BA_Germany_labour_demand_comparison.xlsx
Needs:  pip install pandas openpyxl
NOTE: column names below follow the workbook layout (sheet names, header on row 3). If a sheet changes shape,
      adjust the `names` lists. The output contains aggregates only (no personal data)."""
import sys, json, pandas as pd
f = sys.argv[1]
rd = lambda t: pd.read_excel(f, t, header=2)
def cols(df, names): df = df.iloc[:, :len(names)].copy(); df.columns = names; return df
v  = cols(pd.read_excel(f, 'Volumes'), ['sec','m','ss','ba','live'])
o3 = cols(rd('Occupations ISCO-3'), ['sec','code','name','ss','ss_sh','ba','ba_sh','live','live_sh','gap'])
o4 = cols(rd('Occupations ISCO-4'), ['sec','code','title','ss','ss_sh','ba','ba_sh','live','live_sh','ratio','days','gt3','short','hard','a','b','c'])
st = cols(rd('States'), ['sec','state','ss','ss_sh','ba','ba_sh','live','live_sh','idx'])
em = cols(rd('Employer types'), ['sec','type','ss','ss_sh','live','live_sh','gap'])
lg = cols(rd('Language CEFR'), ['sec','lvl','ss','ss_sh','ba','ba_sh'])
bo = cols(rd('BA official by ISCO'), ['m','sec','isco','title','stock','inflow','unemp'])
vs = pd.read_excel(f, 'Visa and relocation')
bo['isco'] = bo.isco.astype(str); o4['code'] = o4.code.astype(str)
nn = lambda d: json.loads(d.to_json(orient='records'))
out = {'sources': {'ba_official': 'BA Statistik, registered vacancies by occupation (KldB 2010 to ISCO-08), count dates 15 May and 15 Jun 2026',
                   'ba_live': 'BA Jobboerse postings, 20 November 2026 (not time-matched)',
                   'stepstone': 'StepStone Germany, scraped 15-30 Jun 2026'}, 'sectors': {}}
for s in ['Healthcare', 'Hospitality', 'Construction', 'Logistics & Transport']:
    b = bo[bo.sec.str.lower().str.startswith(s[:4].lower())]
    jun, may = b[b.m.astype(str).str.startswith('2026-06')], b[b.m.astype(str).str.startswith('2026-05')]
    u = jun.set_index('isco')
    d4 = o4[o4.sec == s].copy()
    d4['hard'] = ((d4.gt3 >= 60) | (d4.short >= 2)).astype(int)      # report's hard-to-fill rule
    d4['upv'] = d4.code.map(lambda c: round(u.unemp[c] / u.stock[c], 2) if c in u.index and u.stock[c] else None)
    vol = v[(v.sec == s) & v.m.astype(str).str.startswith('In sector')].iloc[0]
    out['sectors'][s] = {
        'vol': {'ss': int(vol.ss), 'ba': int(vol.ba), 'live': int(vol.live)},
        'ba_may': int(may.stock.sum()), 'ba_jun': int(jun.stock.sum()), 'unemp': int(jun.unemp.sum()), 'inflow': int(jun.inflow.sum()),
        'occ3': nn(o3[o3.sec == s][['code','name','ss_sh','ba_sh']]),
        'occ4': nn(d4.sort_values('ba', ascending=False).head(12)[['code','title','ba','days','gt3','short','hard','upv','ss']]),
        'states': nn(st[st.sec == s][['state','ss_sh','ba_sh','idx']]),
        'emp': nn(em[em.sec == s][['type','ss_sh','live_sh']]),
        'lang': nn(lg[lg.sec == s][['lvl','ss_sh','ba_sh']]),
        'visa': nn(vs[vs.iloc[:, 0] == s]) if len(vs) else []}
json.dump(out, open('data/germany/ba-benchmark.json', 'w'), separators=(',', ':'), default=str)
print('written data/germany/ba-benchmark.json')
