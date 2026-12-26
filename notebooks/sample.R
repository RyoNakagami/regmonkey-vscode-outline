# %% [markdown]
# # Sales EDA (R)
# ## Data

# %% tags=["parameters"]
seed <- 42  # TODO: read from commandArgs()
n <- 365

# %% Build the frame
set.seed(seed)
dates <- as.Date("2025-01-01") + 0:(n - 1)
weekend <- format(dates, "%u") %in% c("6", "7")
sales <- rnorm(n, mean = ifelse(weekend, 120, 100), sd = 15)  # HACK: fixed sd
df <- data.frame(date = dates, weekend = weekend, sales = sales)

## Aggregation

# %%
aggregate(sales ~ weekend, data = df, FUN = mean)
