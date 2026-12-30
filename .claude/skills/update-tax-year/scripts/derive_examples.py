"""test/examples.ts と住宅ローン控除のテストに使う期待値を求める。

src/tax.ts とは別に、国税庁と総務省の式から分数で計算する。
年分を更新するときは、src/tax.ts を見ずに一次資料から値を書き換える。
    python3 scripts/derive_examples.py
"""
from fractions import Fraction as F
import json

# --- 年分ごとに見直す値（令和8年分・令和9年度） ---
RESIDENT_BASIC = 430_000                      # 住民税の基礎控除
SURTAX = F(1021, 1000)                        # 復興特別所得税などを含む倍率
BRACKETS = ((1_950_000, 5), (3_300_000, 10), (6_950_000, 20), (9_000_000, 23), (18_000_000, 33), (10**12, 40))
# 扶養の区分: (住民税の控除額, 人的控除差)。単位は万円
DEPENDENTS = {"young": (0, 0), "teen": (33, 5), "student": (45, 18), "adult": (33, 5), "senior": (38, 10), "parent": (45, 13)}


def salary_income(pay):
    """給与所得。660万円未満は4千円刻み。219万1,000円〜220万円の端数の区分は扱わない。"""
    if pay < 2_200_000:
        assert pay < 2_191_000
        return max(0, pay - 740_000)
    step = pay // 4000 * 1000
    if pay < 3_600_000:
        return int(step * F(28, 10) - 80_000)
    if pay < 6_600_000:
        return int(step * F(32, 10) - 440_000)
    if pay < 8_500_000:
        return int(pay * F(9, 10)) - 1_100_000
    return pay - 1_950_000


def basic_deduction(income):
    """所得税の基礎控除。"""
    return 1_040_000 if income <= 4_890_000 else 670_000 if income <= 6_550_000 else 620_000


def income_tax(taxable):
    taxable = max(0, taxable // 1000 * 1000)
    tax, previous = F(0), 0
    for ceiling, rate in BRACKETS:
        tax += F(rate, 100) * max(0, min(taxable, ceiling) - previous)
        previous = ceiling
    return taxable, tax


def solve(pay, insurance, mortgage=0, category="normal", one_stop=False, **extra):
    children = sum(extra.get(k, 0) for k in ("young", "teen", "student"))
    income = salary_income(pay)
    if children:                              # 所得金額調整控除
        income -= max(0, min(pay, 10_000_000) - 8_500_000) // 10
    family = gap = 0
    if extra.get("spouse"):
        assert income <= 9_000_000            # 配偶者控除が減る区分は扱わない
        family, gap = 33, 5
    for key, (deduction, difference) in DEPENDENTS.items():
        family += deduction * extra.get(key, 0)
        gap += difference * extra.get(key, 0)
    people = sum(extra.get(k, 0) for k in DEPENDENTS) + bool(extra.get("spouse"))
    exempt = income <= (350_000 * (people + 1) + 420_000 if people else 450_000)
    other = insurance + extra.get("ideco", 0) + extra.get("medical", 0)

    taxable = max(0, (income - other - family * 10_000 - RESIDENT_BASIC) // 1000 * 1000)
    personal_gap = (gap + 5) * 10_000
    adjustment = F(5, 100) * (min(personal_gap, taxable) if taxable <= 2_000_000
                              else max(50_000, personal_gap - (taxable - 2_000_000)))
    levy = F(0) if exempt else F(taxable, 10) - adjustment

    basic = basic_deduction(income)
    base = taxable - personal_gap - (basic - 480_000)
    rate = 0 if base < 0 else next(r for ceiling, r in BRACKETS if base <= ceiling)
    refund = F(rate, 100) * SURTAX            # 所得税からの控除の割合
    special = F(9, 10) - refund               # 特例分の割合（100％ − 基本分10％ − 所得税率）
    limit = 2000 + int(levy / 5 / special) if levy else 0
    result = dict(income=income, taxable=taxable, levy=float(levy), rate=rate, limit=limit)
    if not mortgage:
        return result

    net = income - other - family * 10_000 - basic
    share, cap = (F(7, 100), 136_500) if category == "special" else (F(5, 100), 97_500)

    def housing(donation):
        """所得税分、住民税分、控除後の所得税。"""
        amount, tax = income_tax(net - (0 if one_stop else donation))
        national = min(mortgage, tax)
        # 2025年以前の入居では、基礎控除の引上げ前の課税所得で上限を判定する
        ceiling = amount if category == "new" or not amount else amount + basic - 480_000
        return national, min(mortgage - national, F(cap), ceiling * share, levy), tax - national

    fraction = F(1) if one_stop else 1 - refund   # 寄附のうち住民税から引く割合
    before = housing(0)
    best = next((d for d in range(limit - 2000, 0, -1)
                 if sum(housing(d)[:2]) >= sum(before[:2]) and d * fraction <= levy - housing(d)[1]), 0)
    after = housing(best)
    saved = (before[2] - after[2]) * SURTAX + best * fraction + after[1] - before[1]
    return dict(result, limit=best + 2000 if best else 0, national=float(after[0]), local=float(after[1]),
                burden=round(best + 2000 - saved) if best else 0)


EXAMPLES = [
    (1_100_000, 100_000, {}), (2_000_000, 300_000, {}), (4_000_000, 600_000, {}), (5_000_000, 750_000, {}),
    (6_500_000, 950_000, {}), (7_500_000, 1_100_000, {}), (9_000_000, 1_250_000, {}), (12_000_000, 1_500_000, {}),
    (16_000_000, 1_700_000, {}), (20_000_000, 1_800_000, {}),
    *[(7_000_000, 1_000_000, {k: 1}) for k in ("young", "spouse", "teen", "student", "adult", "senior", "parent")],
    (7_000_000, 1_000_000, dict(spouse=1, teen=1, student=1)), (5_000_000, 700_000, dict(spouse=1, student=2)),
    (10_000_000, 1_300_000, dict(young=1)), (6_000_000, 900_000, dict(ideco=240_000)), (6_000_000, 900_000, dict(medical=150_000)),
]
HOUSING = [
    (300_000, {}), (500_000, {}), (500_000, dict(category="new")), (600_000, {}),
    (600_000, dict(category="special")), (600_000, dict(one_stop=True)),
]

if __name__ == "__main__":
    print("# 年収, 社会保険料, 追加の条件, 給与所得, 課税所得, 所得割額, 所得税率, 上限")
    for pay, insurance, extra in EXAMPLES:
        r = solve(pay, insurance, **extra)
        print(json.dumps([pay, insurance, extra, *(r[k] for k in ("income", "taxable", "levy", "rate", "limit"))]))
    print("# 住宅ローン控除（年収800万円、社会保険料120万円）")
    for mortgage, option in HOUSING:
        r = solve(8_000_000, 1_200_000, mortgage=mortgage, **option)
        print(mortgage, option, {k: r[k] for k in ("limit", "national", "local", "burden")})
