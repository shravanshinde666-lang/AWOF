import type { GuideContent } from "./kit";

/* Plain-language explanations for every AWOF stage (shown by <StageGuide />). */
export const guides: Record<string, GuideContent> = {
  upload: {
    what: "You upload a CSV or Excel file. AWOF validates it, stores a safe copy and normalises blank cells into proper missing values.",
    why: "Every later stage reads this exact copy, so results are reproducible and the original file is never modified.",
    read: "After upload you get a preview of the first rows. Check that the columns and values look right before profiling.",
    concepts: ["Datafication", "Data ingestion", "CSV / Excel"],
  },
  intelligence: {
    what: "AWOF profiles every column: data type, missing values, duplicates, outliers, distributions, correlations and the target balance.",
    why: "You cannot choose the right cleaning or model before you understand the data. This is exploratory data analysis (EDA).",
    read: "Start with the KPI tiles (size and quality), then the target analysis (which groups churn more), then the distributions and correlations.",
    concepts: ["Attribute types", "Central tendency", "Dispersion", "Outliers (IQR)", "Correlation", "EDA"],
  },
  configure: {
    what: "You choose the business objective and the target column. AWOF infers the problem type: classification, regression or clustering.",
    why: "The same data can answer different questions. The objective decides which capabilities and models make sense.",
    read: "Confirm the target column and the detected problem type. Warnings explain anything AWOF thinks could go wrong.",
    concepts: ["Problem framing", "Target variable", "Supervised vs unsupervised"],
  },
  capabilities: {
    what: "ACSA (Adaptive Capability Scoring Algorithm) scores 15 data-science capabilities from 0 to 100% using evidence from the profile and the objective.",
    why: "A fixed pipeline runs every step on every dataset. ACSA runs only what this dataset needs, and records the reason for each decision.",
    read: "Green = RUN (score ≥ threshold), amber = OPTIONAL, grey = SKIP. Open a card to see the exact signals behind its score.",
    concepts: ["Data cleaning decisions", "Encoding", "Scaling", "Class imbalance"],
  },
  workflow: {
    what: "AWGA turns the selected capabilities into a dependency-ordered workflow graph, then pruning removes nodes that are not needed.",
    why: "Ordering matters (e.g. encode before training), and removing unnecessary steps saves time without hurting accuracy.",
    read: "Follow the graph left to right. Pruned nodes are listed with the reason they were removed.",
    concepts: ["Data pipeline", "DAG", "Topological order"],
  },
  execution: {
    what: "The preparation steps of the workflow run on a working copy of the dataset, with a log of the shape before and after each step.",
    why: "An auditable transformation log proves exactly what was done to the data, and in what order.",
    read: "Each timeline entry shows the status, duration and its effect on rows and columns. Download the notebook to reproduce it.",
    concepts: ["Data transformation", "Reproducibility"],
  },
  models: {
    what: "AMRA (Adaptive Model Recommendation Algorithm) scores every candidate model for suitability before anything is trained.",
    why: "Training every model is wasteful. Dataset size, feature types, non-linearity and imbalance decide which models fit best.",
    read: "Higher bars are a better fit. The top-ranked models are trained; the reasons list explains each score.",
    concepts: ["Model selection", "Bias–variance", "Linear vs tree models"],
  },
  evaluation: {
    what: "Recommended models are trained on 80% of the data (stratified split) and evaluated on the untouched 20% test set, plus 5-fold cross-validation.",
    why: "The best model is chosen on cross-validation only, so the test score is an honest estimate of real-world performance.",
    read: "Recall = share of real churners we catch. Precision = share of alerts that are correct. ROC-AUC = ranking quality (0.5 random, 1.0 perfect).",
    concepts: ["Train-test split", "Cross-validation", "Confusion matrix", "Precision / Recall", "ROC-AUC", "Over-fitting"],
  },
  explainability: {
    what: "AWOF explains the best model globally (which features matter most) and locally (why one specific customer got their prediction).",
    why: "A model the business cannot understand will not be trusted or acted on. Explanations also reveal data problems and bias.",
    read: "Longer bars = stronger influence. In a single-row explanation, red bars push towards the positive class and teal bars push away from it.",
    concepts: ["Feature importance", "Permutation importance", "Local explanation"],
  },
  business: {
    what: "CIPS (Customer Impact Prioritisation Score) combines each customer's predicted risk with their business value into one 0–100 score.",
    why: "Not every at-risk customer is equally valuable. CIPS tells the retention team who to contact first.",
    read: "Top-right of the scatter = high risk and high value, so act first. The table can be filtered, sorted and exported as CSV.",
    concepts: ["Decision making", "Risk scoring", "Prescriptive analytics"],
  },
  research: {
    what: "AWOF's adaptive pipeline is benchmarked against a fixed 'run everything' pipeline on the same data.",
    why: "This is the research claim of the project: adaptive workflows run fewer modules and models for comparable accuracy.",
    read: "Compare the primary metric, runtime, memory and module counts side by side. Lower runtime with equal accuracy means AWOF wins.",
    concepts: ["Experimental design", "Baseline comparison", "Benchmarking"],
  },
  history: {
    what: "Every dataset you analysed, with the stages it completed.",
    why: "Lets you reopen an earlier analysis without re-running it.",
    read: "Open a project to continue from its latest stage, or delete runs you no longer need.",
  },
};
