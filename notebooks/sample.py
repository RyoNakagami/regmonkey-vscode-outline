# %% [markdown]
# # Sales EDA
# Hypothesis: weekend sales are higher than weekday sales
#
# ## Data

# %% tags=["parameters"]
seed = 42  # TODO: make this a CLI argument
n = 365

# %% Build the frame
import random
from datetime import date, timedelta

rng = random.Random(seed)  # FIXME(ryo): use numpy
dates = [date(2025, 1, 1) + timedelta(days=i) for i in range(n)]
weekend = [d.weekday() >= 5 for d in dates]
sales = [rng.gauss(120 if w else 100, 15) for w in weekend]

## Aggregation (not listed: in Python only "# %% [markdown]" cells are markdown)

# %%
mean_weekend = sum(s for s, w in zip(sales, weekend) if w) / sum(weekend)
print(mean_weekend)

# %% [markdown]
"""
## Result

Docstring-style markdown cell.
"""
