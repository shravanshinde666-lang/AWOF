# AWOF: Presentation and Demo Guide (Group K-11)

## 1. Two-part demo (about 15 minutes)

**Part A: the data science (notebook), about 8 minutes**
Open `notebooks/AWOF_Telco_Churn_Data_Science.ipynb`, or the `.html` copy if Jupyter is unavailable.
It is already executed, so scroll through it; there is no need to re-run it live.

| Show | Say in one line |
|---|---|
| §1 Population vs sample plot | "Sample means become normal (CLT); a 95% CI from one sample contains the true mean." |
| §2 Attribute-type table and stats | "Nominal, binary (symmetric/asymmetric), ordinal, discrete vs continuous; TotalCharges is skewed." |
| §3.1 Data quality | "isna() says 0 missing, but 11 blanks hide in TotalCharges. They are tenure-0 customers, so the fix is 0, not the mean." |
| §3.3 Chi-square table | "Contract, security, tech support and payment method are significant; gender is not." |
| §4.3 PCA 2-D/3-D | "Implemented with NumPy eigen-decomposition, matched against sklearn." |
| §5.3 Churn-driver bars | Month-to-month 43% vs two-year 3%; electronic check 45%; fibre 42% |
| §5.6 Model table and confusion matrix | "Selected on cross-validated F1, not test accuracy; Random Forest catches 77% of churners." |
| §5.7 Over-fitting curve | "Train AUC goes to 1.0 while validation drops; best depth is 5." |
| §6.2 Regression | "Simple LR R² 0.69, multiple LR R² 0.999: the interaction term recovers tenure × monthly." |
| §7 Segment table | "New + month-to-month + fibre churns 70%; churn costs 30% of monthly revenue." |
| §8 AWOF ACSA chart | "Our engine reached the same decisions automatically." |

**Part B: the AWOF web app, about 7 minutes**
1. Start the backend: `.\backend\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload`
2. Start the frontend: `cd frontend; npm.cmd run dev`, then open http://localhost:5173
3. Upload `datasets/raw/Telco-Customer-Churn.csv`, then walk through: Dataset Intelligence →
   Configure (objective *Analyze Retention*, target `Churn`) → Capability Scores → Workflow →
   Execution → Model Selection → Evaluation → Explainability → Business Intelligence → Report.

> Do **not** run `pytest` before the demo. The tests write sample datasets into
> `storage/awof.db`, and they will show up in Project History.

## 2. Syllabus coverage

| Unit | Where it appears |
|---|---|
| I: Intro, inference, distributions, fitting, over-fitting | Notebook §1, §5.7 |
| II: Attribute types, central tendency, dispersion, graphics | Notebook §2; app page *Dataset Intelligence* |
| III: Cleaning, outliers, hypothesis testing, transformation, encoding | Notebook §3; app *Execution* (preprocessing) |
| IV: NumPy, PCA, Pandas loc/iloc, lists/dicts | Notebook §4; `awof/feature_engineering/pca.py` |
| V: EDA, feature engineering, split, CV, confusion matrix, metrics | Notebook §5; app *Evaluation* |
| VI: Bar/box/hist/line/scatter/3-D, linear and multiple regression | Notebook §6; `awof/visualization/` |

## 3. Likely viva questions

- **Why not use accuracy?** The data is 73/27 imbalanced. Predicting "no churn" for everyone gives
  73.5% accuracy and catches nobody, so we optimise recall and F1.
- **What is data leakage and how did you avoid it?** Scaling and encoding are fitted inside a
  `Pipeline` on the training folds only; the test set is used once, at the end.
- **Why fill TotalCharges with 0 and not the mean?** Those 11 customers have tenure 0: they were
  never billed, so 0 is the true value.
- **Why Mann-Whitney instead of a t-test?** The Q-Q plots show the numeric features are not normal.
- **Why drop gender and PhoneService?** Their chi-square p-values are above 0.05, so they show no
  association with churn.
- **What does AWOF add over a normal notebook?** It decides which steps a dataset needs (ACSA
  scores), builds and prunes the workflow graph (AWGA), and records the reason for every decision.
