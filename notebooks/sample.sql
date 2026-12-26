-- %% Daily sales
-- TODO: parameterize the date range
SELECT
    sales_date,
    SUM(amount) AS sales  -- FIXME: exclude refunds
FROM sales
GROUP BY sales_date;

-- %% Weekend vs weekday
/* XXX: weekday numbering depends on the dialect */
SELECT
    EXTRACT(DOW FROM sales_date) IN (0, 6) AS weekend,
    AVG(amount) AS mean_sales
FROM sales
GROUP BY 1;
