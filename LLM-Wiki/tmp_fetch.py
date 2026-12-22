import requests, json

def get(u, p):
    r = requests.get(u, params=p, timeout=20)
    return r.json()

u = 'https://datacenter-web.eastmoney.com/api/data/v1/get'

# 青岛啤酒 2025 年报 资产负债表关键项
p = {
    'reportName': 'RPT_DMSK_FN_BALANCE',
    'columns': 'ALL',
    'filter': '(SECURITY_CODE="600600")(REPORT_DATE=\'2025-12-31\')',
    'pageNumber': 1, 'pageSize': 3,
}
d = get(u, p)
x = d['result']['data'][0]
for k in ['TOTAL_ASSETS','MONETARYFUNDS','ACCOUNTS_RECE','INVENTORY','FIXED_ASSET','TOTAL_LIABILITIES',
          'ACCOUNTS_PAYABLE','TOTAL_EQUITY','CURRENT_RATIO','DEBT_ASSET_RATIO']:
    print(k, '=', x.get(k))

# 2024 对比
p2 = dict(p); p2['filter'] = '(SECURITY_CODE="600600")(REPORT_DATE=\'2024-12-31\')'
d2 = get(u, p2)
x2 = d2['result']['data'][0]
print('--- 2024 ---')
for k in ['TOTAL_ASSETS','MONETARYFUNDS','INVENTORY','TOTAL_LIABILITIES','TOTAL_EQUITY','DEBT_ASSET_RATIO']:
    print(k, '=', x2.get(k))
