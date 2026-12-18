// CORE-AF = 3(Prior stroke) + (BMI >24.8) + Prior cardioversion + 2(ICD)
//   + Pacemaker + Valvular disease + Substance abuse + CAD + Vascular disease + 4(HF)
// CORE-AF maximum is 16. CORE-AF PLUS adds QT ≥400 ms (+1) and Average RR ≥800 ms (+2)
// and is scored out of 19 only after QT or Average RR is set to Yes.
// Treatment effect: <6 unlikely to benefit, ≥6 likely to benefit.
// CHA2DS2-VASc is commented out. Maximum score was 9.
// Answers stay in the page and are not stored.

const MAX_SCORE = 16;
const MAX_SCORE_PLUS = 19;
// const CHA_MAX = 9;

function entry(id, label, term, weight, hint, domainLetter, domainName) {
  const factor = { id, label, term, weight };
  if (hint) factor.hint = hint;
  if (domainLetter) factor.domainLetter = domainLetter;
  if (domainName) factor.domainName = domainName;
  return factor;
}

const FACTORS = [
  entry("stroke", "Prior stroke", "Prior stroke", 3, "", "C", "Cerebrovascular burden"),
  entry("bmi", "BMI >24.8 kg/m²", "BMI", 1, "", "O", "Overweight/adiposity"),
  entry("cardioversion", "Prior cardioversion", "Cardioversion", 1, "", "R", "Rhythm and electrical history"),
  entry("icd", "Implantable cardioverter-defibrillator (ICD)", "ICD", 2, "", "R", "Rhythm and electrical history"),
  entry("pacemaker", "Pacemaker", "Pacemaker", 1, "", "R", "Rhythm and electrical history"),
  entry("valve", "Valvular disease", "Valvular disease", 1, "", "E", "Extracardiac and structural burden"),
  entry("substance", "Substance abuse", "Substance abuse", 1, "", "E", "Extracardiac and structural burden"),
  entry("cad", "Coronary artery disease", "CAD", 1, "", "A", "Atherosclerotic burden"),
  entry("vascular", "Vascular disease", "Vascular disease", 1, "", "A", "Atherosclerotic burden"),
  entry("hf", "Heart failure", "HF", 4, "", "F", "Failure substrate")
];

const ECG_FACTORS = [
  entry("qt", "QT ≥400 ms", "QT", 1, "", "", "Prolonged repolarization"),
  entry("rr", "Average RR ≥800 ms", "RR", 2, "", "", "Slower ventricular rate")
];

/*
const CHA2DS2 = [
  { id: "cha-age", label: "Age", options: [
    { value: "lt65", text: "<65", points: 0 },
    { value: "65-74", text: "65-74", points: 1 },
    { value: "gte75", text: "≥75", points: 2 }
  ]},
  { id: "cha-sex", label: "Sex", options: [
    { value: "female", text: "Female", points: 1 },
    { value: "male", text: "Male", points: 0 }
  ]},
  { id: "cha-chf", label: "CHF history", options: [
    { value: "no", text: "No", points: 0 },
    { value: "yes", text: "Yes", points: 1 }
  ]},
  { id: "cha-hypertension", label: "Hypertension history", options: [
    { value: "no", text: "No", points: 0 },
    { value: "yes", text: "Yes", points: 1 }
  ]},
  { id: "cha-stroke", label: "Stroke/TIA/thromboembolism history", options: [
    { value: "no", text: "No", points: 0 },
    { value: "yes", text: "Yes", points: 2 }
  ]},
  { id: "cha-vascular", label: "Vascular disease history \n(prior MI, peripheral artery disease, or aortic plaque)", options: [
    { value: "no", text: "No", points: 0 },
    { value: "yes", text: "Yes", points: 1 }
  ]},
  { id: "cha-diabetes", label: "Diabetes history", options: [
    { value: "no", text: "No", points: 0 },
    { value: "yes", text: "Yes", points: 1 }
  ]}
];
*/

const CATEGORIES = [
  { id: "low", label: "Low risk", max: 3, rate: "24.1%" },
  { id: "intermediate", label: "Intermediate risk", max: 5, rate: "63.9%" },
  { id: "high", label: "High risk", max: 8, rate: "79.9%" },
  { id: "very-high", label: "Very high risk", max: Infinity, rate: "90.3%" }
];

const PLUS_BENEFIT_AT = 6;

const PLUS_CATEGORIES = [
  { id: "no-benefit", label: "Unlikely to benefit", max: PLUS_BENEFIT_AT - 1 },
  { id: "benefit", label: "Likely to benefit", max: Infinity }
];

function factorOptions(factor) {
  if (factor.options) return factor.options;
  return [
    { value: "0", text: "No", points: 0 },
    { value: "1", text: "Yes", points: factor.weight }
  ];
}

function formatPoints(points) {
  return points > 0 ? "+" + points : String(points);
}

function scoreFromList(factors, answersById) {
  return factors.reduce((sum, factor) => {
    return sum + (answersById[factor.id] ? factor.weight : 0);
  }, 0);
}

function scoreFromAnswers(answersById, includeEcg) {
  const clinical = scoreFromList(FACTORS, answersById);
  if (!includeEcg) return clinical;
  return clinical + scoreFromList(ECG_FACTORS, answersById);
}

/*
function chaScoreFromAnswers(answersById) {
  return CHA2DS2.reduce((sum, factor) => {
    const option = factor.options.find((item) => item.value === answersById[factor.id]);
    return sum + (option ? option.points : 0);
  }, 0);
}
*/

function categoryFor(score) {
  return CATEGORIES.find((category) => score <= category.max);
}

function plusCategoryFor(score) {
  return score < PLUS_BENEFIT_AT ? PLUS_CATEGORIES[0] : PLUS_CATEGORIES[1];
}

function plusIsActive(ecgAnswers) {
  return ECG_FACTORS.some((factor) => Boolean(ecgAnswers[factor.id]));
}

function featureFlags(answersById) {
  const flags = {};
  for (const factor of FACTORS) {
    flags[factor.id] = Boolean(answersById[factor.id]);
  }
  return flags;
}

function createChoice(factor) {
  const options = factorOptions(factor);
  const choice = document.createElement("div");
  choice.className = "choice";
  choice.id = factor.id;
  choice.setAttribute("role", "radiogroup");
  choice.setAttribute("aria-label", factor.label);

  const defaultOption = options.find((option) => option.points === 0) || options[0];

  options.forEach(function (option) {
    const input = document.createElement("input");
    input.type = "radio";
    input.name = factor.id;
    input.id = factor.id + "-" + option.value;
    input.value = option.value;
    input.dataset.points = String(option.points);
    input.checked = option === defaultOption;

    const optionLabel = document.createElement("label");
    optionLabel.htmlFor = input.id;
    optionLabel.append(option.text);

    const points = document.createElement("span");
    points.className = "choice-points";
    points.textContent = formatPoints(option.points);
    optionLabel.append(points);
    choice.append(input, optionLabel);
  });

  return choice;
}

function createFactorRow(factor) {
  const row = document.createElement("div");
  row.className = "factor";

  const label = document.createElement("div");
  label.className = "factor-label";

  const name = document.createElement("span");
  name.className = "factor-name";
  name.textContent = factor.label;
  label.appendChild(name);

  const options = factorOptions(factor);
  const pointsNote = document.createElement("span");
  pointsNote.className = "sr-only";
  pointsNote.textContent = options.length === 2 && options[1].text === "Yes"
    ? (options[1].points === 1 ? "1 point if yes" : options[1].points + " points if yes")
    : options.map((option) => option.text + ", " + formatPoints(option.points)).join("; ");
  label.appendChild(pointsNote);

  if (factor.hint) {
    const hint = document.createElement("span");
    hint.className = "hint";
    hint.id = factor.id + "-hint";
    hint.textContent = factor.hint;
    label.append(hint);
  }

  const choice = createChoice(factor);
  if (factorOptions(factor).length > 2) row.classList.add("choice-wide");
  if (factor.hint) {
    choice.setAttribute("aria-describedby", factor.id + "-hint");
  }

  row.append(label, choice);
  return row;
}

function buildForm(id, factors) {
  const form = document.createElement("form");
  form.id = id;
  form.autocomplete = "off";
  form.noValidate = true;

  let currentGroup = null;
  let currentRows = null;
  let currentKey = null;

  for (const factor of factors) {
    if (factor.domainName) {
      const key = (factor.domainLetter || "") + "|" + factor.domainName;
      if (key !== currentKey) {
        currentKey = key;
        currentGroup = document.createElement("div");
        currentGroup.className = factor.domainLetter ? "domain-group" : "domain-group ecg-group";

        const cell = document.createElement("div");
        cell.className = "domain-cell";

        if (factor.domainLetter) {
          const badge = document.createElement("span");
          badge.className = "domain-letter";
          badge.textContent = factor.domainLetter;
          cell.appendChild(badge);
        }

        const name = document.createElement("span");
        name.className = "domain-name";
        name.textContent = factor.domainName;
        cell.appendChild(name);

        currentRows = document.createElement("div");
        currentRows.className = "domain-rows";

        currentGroup.append(cell, currentRows);
        form.appendChild(currentGroup);
      }
      currentRows.appendChild(createFactorRow(factor));
    } else {
      currentKey = null;
      form.appendChild(createFactorRow(factor));
    }
  }

  form.addEventListener("change", update);
  return form;
}

function resetChoices(form) {
  form.querySelectorAll(".choice").forEach((choice) => {
    const inputs = Array.from(choice.querySelectorAll("input"));
    const zero = inputs.find((input) => input.dataset.points === "0") || inputs[0];
    if (zero) zero.checked = true;
  });
}

function renderForm() {
  const afForm = buildForm("score-form", FACTORS);
  const ecgForm = buildForm("ecg-form", ECG_FACTORS);
  // const chaForm = buildForm("cha-form", CHA2DS2);
  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.className = "reset";
  clearButton.textContent = "Clear all";
  clearButton.addEventListener("click", () => {
    resetChoices(afForm);
    // resetChoices(chaForm);
    resetChoices(ecgForm);
    update();
  });

  document.getElementById("factors").replaceChildren(afForm);
  document.getElementById("plus-factors").replaceChildren(ecgForm);
  // document.getElementById("cha-factors").replaceChildren(chaForm);
  document.getElementById("clear-slot").replaceChildren(clearButton);
  // document.getElementById("cha-max").textContent = String(CHA_MAX);
}

function readFactorAnswers(factors) {
  const answers = {};
  for (const factor of factors) {
    const selected = document.querySelector("input[name='" + factor.id + "']:checked");
    answers[factor.id] = Boolean(selected) && selected.value === "1";
  }
  return answers;
}

function readAnswers() {
  return readFactorAnswers(FACTORS);
}

function readEcgAnswers() {
  return readFactorAnswers(ECG_FACTORS);
}

/*
function readChaAnswers() {
  const answers = {};
  for (const factor of CHA2DS2) {
    const selected = document.querySelector("input[name='" + factor.id + "']:checked");
    answers[factor.id] = selected ? selected.value : "";
  }
  return answers;
}
*/

function arcPoint(fraction) {
  const phi = Math.PI * (1 - fraction);
  const x = 100 + 78 * Math.cos(phi);
  const y = 100 - 78 * Math.sin(phi);
  return x.toFixed(2) + " " + y.toFixed(2);
}

function setArcPaths(meter, bounds) {
  meter.querySelectorAll(".arc").forEach((arc, index) => {
    arc.setAttribute(
      "d",
      "M " + arcPoint(bounds[index]) + " A 78 78 0 0 1 " + arcPoint(bounds[index + 1])
    );
  });
}

function setGaugeScale(max) {
  setArcPaths(document.getElementById("meter"), [0, 3.5 / max, 5.5 / max, 8.5 / max, 1]);
  document.getElementById("gauge-max").textContent = String(max);
}

function setPlusGauge() {
  setArcPaths(document.getElementById("plus-meter"), [0, 5.5 / MAX_SCORE_PLUS, 1]);
}

function placeNeedle(id, score, max) {
  const clamped = Math.min(max, Math.max(0, score));
  const degrees = (clamped / max) * 180 - 90;
  document.getElementById(id).setAttribute(
    "transform",
    "rotate(" + degrees + " 100 100)"
  );
}

function markCurrentArc(meter, categoryId) {
  meter.querySelectorAll(".arc").forEach((item) => {
    item.classList.toggle("is-current", item.dataset.category === categoryId);
  });
}

function update() {
  const answers = readAnswers();
  const ecgAnswers = readEcgAnswers();
  const scored = Object.assign({}, answers, ecgAnswers);
  const score = scoreFromAnswers(answers);
  const plusScore = scoreFromAnswers(scored, true);
  const category = categoryFor(score);
  // const chaAnswers = readChaAnswers();
  // const chaScore = chaScoreFromAnswers(chaAnswers);

  for (const factor of FACTORS) {
    const on = answers[factor.id];
    document.getElementById(factor.id).closest(".factor").classList.toggle("is-yes", on);
  }

  for (const factor of ECG_FACTORS) {
    const on = Boolean(ecgAnswers[factor.id]);
    document.getElementById(factor.id).closest(".factor").classList.toggle("is-yes", on);
  }

  /*
  for (const factor of CHA2DS2) {
    const option = factor.options.find((item) => item.value === chaAnswers[factor.id]);
    const on = Boolean(option) && option.points > 0;
    document.getElementById(factor.id).closest(".factor").classList.toggle("is-yes", on);
  }
  */

  document.getElementById("score").textContent = String(score);
  document.getElementById("score-line").className = "score-line " + category.id;

  const riskEl = document.getElementById("risk-label");
  riskEl.textContent = category.label;
  riskEl.className = "risk-label " + category.id;

  const rateEl = document.getElementById("failure-rate");
  rateEl.textContent = category.rate;
  rateEl.className = "risk-label " + category.id;

  const meter = document.getElementById("meter");
  meter.setAttribute("aria-valuemax", String(MAX_SCORE));
  meter.setAttribute("aria-valuenow", String(score));
  meter.setAttribute(
    "aria-valuetext",
    "Score " + score + " of " + MAX_SCORE + ", " + category.label.toLowerCase() +
    ". Observed composite failure rate " + category.rate + "."
  );
  meter.dataset.category = category.id;
  setGaugeScale(MAX_SCORE);
  placeNeedle("needle", score, MAX_SCORE);
  markCurrentArc(meter, category.id);

  document.getElementById("status").textContent =
    "Score " + score + ". " + category.label + ". Observed composite failure rate " + category.rate + ".";

  const plusActive = plusIsActive(ecgAnswers);
  const shownPlus = plusActive ? plusScore : 0;
  const shownPlusCategory = plusCategoryFor(shownPlus);

  const effectEl = document.getElementById("plus-effect");
  const plusMeter = document.getElementById("plus-meter");
  setPlusGauge();

  document.getElementById("plus-score").textContent = String(shownPlus);
  document.getElementById("plus-score-line").className = "score-line " + shownPlusCategory.id;
  effectEl.textContent = shownPlusCategory.label;
  effectEl.className = "risk-label " + shownPlusCategory.id;
  plusMeter.setAttribute("aria-valuemax", String(MAX_SCORE_PLUS));
  plusMeter.setAttribute("aria-valuenow", String(shownPlus));
  plusMeter.setAttribute(
    "aria-valuetext",
    "Score " + shownPlus + " of " + MAX_SCORE_PLUS + ", " + shownPlusCategory.label.toLowerCase() + "."
  );
  plusMeter.dataset.category = shownPlusCategory.id;
  placeNeedle("plus-needle", shownPlus, MAX_SCORE_PLUS);
  markCurrentArc(plusMeter, shownPlusCategory.id);
  document.getElementById("plus-status").textContent =
    "CORE-AF PLUS score " + shownPlus + " of " + MAX_SCORE_PLUS + ". " + shownPlusCategory.label + ".";

  // document.getElementById("cha-score").textContent = String(chaScore);
  // document.getElementById("cha-status").textContent =
  //   "CHA2DS2-VASc score " + chaScore + " of " + CHA_MAX + ".";

  return {
    features: featureFlags(answers),
    ecg: ecgAnswers,
    score: score,
    max: MAX_SCORE,
    category: category.id,
    plusScore: shownPlus,
    plusMax: MAX_SCORE_PLUS,
    plusActive: plusActive,
    plusCategory: shownPlusCategory.id
    // chaScore: chaScore
  };
}

function init() {
  renderForm();
  update();
}

if (typeof document !== "undefined") {
  init();
}

function selfCheck() {
  const weightSum = FACTORS.reduce((sum, factor) => sum + factor.weight, 0);
  if (weightSum !== MAX_SCORE) {
    throw new Error("Weights sum to " + weightSum + ", expected " + MAX_SCORE);
  }

  const ecgSum = ECG_FACTORS.reduce((sum, factor) => sum + factor.weight, 0);
  if (weightSum + ecgSum !== MAX_SCORE_PLUS) {
    throw new Error("CORE-AF PLUS weights sum to " + (weightSum + ecgSum) + ", expected " + MAX_SCORE_PLUS);
  }

  const cases = [
    [{}, 0, "low"],
    [{ cad: true, vascular: true }, 2, "low"],
    [{ icd: true }, 2, "low"],
    [{ cad: true, vascular: true, bmi: true }, 3, "low"],
    [{ stroke: true }, 3, "low"],
    [{ hf: true }, 4, "intermediate"],
    [{ icd: true, cad: true }, 3, "low"],
    [{ hf: true, cad: true }, 5, "intermediate"],
    [{ stroke: true, icd: true }, 5, "intermediate"],
    [{ stroke: true, icd: true, cad: true }, 6, "high"],
    [{ hf: true, icd: true }, 6, "high"],
    [{ stroke: true, icd: true, cad: true, vascular: true }, 7, "high"],
    [{ hf: true, stroke: true }, 7, "high"],
    [{ hf: true, stroke: true, cad: true }, 8, "high"],
    [{ hf: true, stroke: true, icd: true }, 9, "very-high"],
    [{
      cad: true,
      vascular: true,
      hf: true,
      stroke: true,
      bmi: true,
      cardioversion: true,
      valve: true,
      icd: true,
      pacemaker: true,
      substance: true
    }, 16, "very-high"],
    [{
      cad: true,
      vascular: true,
      hf: true,
      stroke: true,
      bmi: true,
      cardioversion: true,
      valve: true,
      icd: true,
      pacemaker: true,
      substance: true,
      qt: true,
      rr: true
    }, 16, "very-high"]
  ];

  const rates = {
    low: "24.1%",
    intermediate: "63.9%",
    high: "79.9%",
    "very-high": "90.3%"
  };

  for (const [answers, expectedScore, expectedId] of cases) {
    const score = scoreFromAnswers(answers);
    const category = categoryFor(score);
    if (score !== expectedScore || category.id !== expectedId || category.rate !== rates[expectedId]) {
      throw new Error(
        "Expected " + expectedScore + " " + expectedId + " " + rates[expectedId] +
        " but got " + score + " " + category.id + " " + category.rate
      );
    }
  }

  const plusCases = [
    [{ qt: true }, 1],
    [{ rr: true }, 2],
    [{ qt: true, rr: true }, 3],
    [{ hf: true, qt: true, rr: true }, 7],
    [{
      cad: true,
      vascular: true,
      hf: true,
      stroke: true,
      bmi: true,
      cardioversion: true,
      valve: true,
      icd: true,
      pacemaker: true,
      substance: true,
      qt: true,
      rr: true
    }, 19]
  ];

  for (const [answers, expectedScore] of plusCases) {
    const score = scoreFromAnswers(answers, true);
    if (score !== expectedScore) {
      throw new Error("Expected CORE-AF PLUS " + expectedScore + " but got " + score);
    }
  }

  const treatmentCases = [
    [{}, 0, "no-benefit"],
    [{ hf: true, cad: true }, 5, "no-benefit"],
    [{ hf: true, qt: true }, 5, "no-benefit"],
    [{ hf: true, icd: true }, 6, "benefit"],
    [{ stroke: true, qt: true, rr: true }, 6, "benefit"],
    [{ hf: true, rr: true }, 6, "benefit"],
    [{
      cad: true,
      vascular: true,
      hf: true,
      stroke: true,
      bmi: true,
      cardioversion: true,
      valve: true,
      icd: true,
      pacemaker: true,
      substance: true,
      qt: true,
      rr: true
    }, 19, "benefit"]
  ];

  for (const [answers, expectedScore, expectedId] of treatmentCases) {
    const score = scoreFromAnswers(answers, true);
    const category = plusCategoryFor(score);
    const clinical = categoryFor(scoreFromAnswers(answers));
    if (score !== expectedScore || category.id !== expectedId) {
      throw new Error(
        "Expected CORE-AF PLUS treatment " + expectedScore + " " + expectedId +
        " but got " + score + " " + category.id
      );
    }
    if (expectedScore === 6 && answers.hf && answers.rr && clinical.id !== "intermediate") {
      throw new Error("Clinical score should stay intermediate when only ECG points cross 6");
    }
  }

  if (plusIsActive({}) || plusIsActive({ qt: false, rr: false })) {
    throw new Error("CORE-AF PLUS should stay inactive until QT or RR is yes");
  }
  if (!plusIsActive({ qt: true }) || !plusIsActive({ rr: true }) || !plusIsActive({ qt: true, rr: true })) {
    throw new Error("CORE-AF PLUS should activate when QT or RR is yes");
  }

  /*
  const chaMax = CHA2DS2.reduce((sum, factor) => {
    return sum + Math.max.apply(null, factor.options.map((option) => option.points));
  }, 0);
  if (chaMax !== CHA_MAX) {
    throw new Error("CHA2DS2-VASc weights sum to " + chaMax + ", expected " + CHA_MAX);
  }

  const chaCases = [
    [{}, 0],
    [{ "cha-age": "lt65", "cha-sex": "male" }, 0],
    [{ "cha-age": "65-74" }, 1],
    [{ "cha-age": "gte75" }, 2],
    [{ "cha-sex": "female" }, 1],
    [{ "cha-stroke": "yes" }, 2],
    [{ "cha-chf": "yes", "cha-hypertension": "yes", "cha-diabetes": "yes", "cha-vascular": "yes" }, 4],
    [{
      "cha-age": "gte75",
      "cha-sex": "female",
      "cha-chf": "yes",
      "cha-hypertension": "yes",
      "cha-stroke": "yes",
      "cha-vascular": "yes",
      "cha-diabetes": "yes"
    }, 9]
  ];

  for (const [answers, expectedScore] of chaCases) {
    const score = chaScoreFromAnswers(answers);
    if (score !== expectedScore) {
      throw new Error("Expected CHA2DS2-VASc " + expectedScore + " but got " + score);
    }
  }
  */
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    FACTORS,
    ECG_FACTORS,
    // CHA2DS2,
    MAX_SCORE,
    MAX_SCORE_PLUS,
    // CHA_MAX,
    scoreFromAnswers,
    // chaScoreFromAnswers,
    categoryFor,
    plusCategoryFor,
    plusIsActive,
    featureFlags,
    selfCheck
  };
}
