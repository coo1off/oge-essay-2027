"use strict";

const page = document.body.dataset.page;
const plural = new Intl.PluralRules("ru");

function quantity(count, forms) {
  return `${count} ${forms[plural.select(count)] || forms.other}`;
}

function activateVariant() {
  const links = [...document.querySelectorAll("[data-variant-link]")];
  const requested = new URLSearchParams(window.location.search).get("variant");
  const variant = links.some((link) => link.dataset.variantLink === requested) ? requested : "13.3";

  for (const link of links) {
    if (link.dataset.variantLink === variant) {
      link.setAttribute("aria-current", "page");
    }
  }

  for (const panel of document.querySelectorAll("[data-variant]")) {
    panel.hidden = panel.dataset.variant !== variant;
  }

  return variant;
}

function setupAttempts() {
  for (const form of document.querySelectorAll("[data-attempt]")) {
    const field = form.querySelector("textarea");
    const status = form.querySelector("[data-attempt-status]");
    const answer = form.querySelector("[data-attempt-answer]");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!field.value.trim()) {
        status.textContent = "Сначала напиши своё пояснение.";
        status.dataset.kind = "error";
        answer.hidden = true;
        field.focus();
        return;
      }
      delete status.dataset.kind;
      status.textContent = "Сравни свой ответ с примером.";
      answer.hidden = false;
    });

    field.addEventListener("input", () => {
      if (status.dataset.kind === "error") {
        status.textContent = "";
        delete status.dataset.kind;
      }
    });
  }
}

function setupReview(variant) {
  const current = document.querySelector(`.review-variant[data-variant="${variant}"]`);
  const steps = [...current.querySelectorAll("[data-step]")];
  const sentences = [...document.querySelectorAll("[data-sentence]")];
  const sourceSelection = document.getElementById("source-selection");
  const returnLink = document.getElementById("return-to-example");
  const sourceDetails = document.getElementById("source-details");

  if (window.matchMedia("(max-width: 780px)").matches) {
    sourceDetails.open = false;
  }

  for (const step of steps) {
    step.id = step.dataset.step;
  }

  function openLinkedStep() {
    const step = steps.find((item) => `#${item.id}` === window.location.hash);
    if (step) {
      step.open = true;
      requestAnimationFrame(() => step.scrollIntoView({ block: "start" }));
    }
  }

  openLinkedStep();
  window.addEventListener("hashchange", openLinkedStep);

  function selectSentences(numbers) {
    for (const sentence of sentences) {
      sentence.setAttribute("aria-pressed", String(numbers.includes(sentence.dataset.sentence)));
    }
    sourceSelection.textContent = numbers.length
      ? `${numbers.length === 1 ? "Выделено предложение" : "Выделены предложения"} ${numbers.join(", ")}.`
      : "Выделение снято.";
  }

  for (const sentence of sentences) {
    sentence.addEventListener("click", () => {
      const selected = sentence.getAttribute("aria-pressed") === "true";
      selectSentences(selected ? [] : [sentence.dataset.sentence]);
    });
  }

  for (const button of current.querySelectorAll("[data-show-source]")) {
    button.addEventListener("click", () => {
      const numbers = button.dataset.showSource.split(",");
      const first = sentences.find((sentence) => sentence.dataset.sentence === numbers[0]);
      const origin = button.closest("[data-step], .lesson-card");
      sourceDetails.open = true;
      selectSentences(numbers);
      returnLink.href = `#${origin.id}`;
      returnLink.hidden = false;
      first.focus({ preventScroll: true });
      first.scrollIntoView({ block: "center", inline: "nearest" });
    });
  }

  const chain = current.querySelector("[data-chain]");
  const stages = [...chain.querySelectorAll("[data-stage]")];
  const parts = chain.querySelectorAll("[data-chain-part]");

  function setStage(active) {
    for (const stage of stages) {
      stage.setAttribute("aria-pressed", String(stage.dataset.stage === active));
    }
    for (const part of parts) {
      part.hidden = part.dataset.chainPart !== active;
    }
  }

  setStage("detail");
  for (const stage of stages) {
    stage.addEventListener("click", () => setStage(stage.dataset.stage));
  }
}

function countWords(text) {
  const normalized = text
    .replace(/(?<!\p{L})(?:\p{Lu}\.[ \t]*){1,2}(?=\p{Lu}\p{Ll})/gu, "")
    .replace(/(?<!\p{L})т\.\s*[деп]\./giu, "");

  return normalized.split(/\s+/u).filter((part) => /\p{L}/u.test(part)).length;
}

function setupPractice(variant) {
  const draft = document.getElementById("draft");
  const count = document.getElementById("word-count");
  const save = document.getElementById("save-status");
  const status = document.getElementById("action-status");
  const manualCopy = document.getElementById("manual-copy");
  const copyPayload = document.getElementById("copy-payload");
  const theme = document.querySelector(`[data-topic="${variant}"]`).textContent.trim();
  const passage = [...document.querySelectorAll("#practice-passage li")].map((line) => line.textContent.trim()).join("\n");
  const storageKey = `oge-essay-2027:practice:${variant}`;

  function showStorageError() {
    save.textContent = "Браузер не даёт сохранить черновик. Скачай или скопируй текст перед уходом.";
    save.dataset.kind = "error";
  }

  function updateCount() {
    const words = countWords(draft.value);
    const text = quantity(words, { one: "слово", few: "слова", other: "слов" });
    count.textContent = words >= 70 ? `${text} · минимум достигнут` : `${text} · минимум 70`;
    count.classList.toggle("enough", words >= 70);
  }

  function showAction(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function hasDraft() {
    if (draft.value.trim()) {
      return true;
    }
    showAction("Напиши хотя бы часть сочинения.", "error");
    draft.focus();
    return false;
  }

  try {
    const savedDraft = localStorage.getItem(storageKey);
    if (savedDraft !== null) {
      draft.value = savedDraft;
      if (savedDraft.trim()) {
        save.textContent = "Черновик восстановлен из памяти браузера.";
      }
    }
  } catch {
    showStorageError();
  }

  updateCount();
  draft.addEventListener("input", () => {
    updateCount();
    status.textContent = "";
    delete status.dataset.kind;
    manualCopy.hidden = true;
    try {
      localStorage.setItem(storageKey, draft.value);
      save.textContent = "Изменения сохранены в этом браузере.";
      delete save.dataset.kind;
    } catch {
      showStorageError();
    }
  });

  document.getElementById("download-draft").addEventListener("click", () => {
    if (!hasDraft()) {
      return;
    }
    let url;
    try {
      const file = new Blob([`ОГЭ-2027 · Задание ${variant}\nТема — ${theme}\n\nСочинение\n${draft.value}\n`], {
        type: "text/plain;charset=utf-8",
      });
      url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `oge-2027-${variant}.txt`;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
      showAction("Скачивание .txt началось.", "success");
    } catch {
      showAction("Не удалось скачать файл. Попробуй скопировать текст.", "error");
    } finally {
      if (url) {
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
    }
  });

  document.getElementById("copy-review").addEventListener("click", async () => {
    manualCopy.hidden = true;
    if (!hasDraft()) {
      return;
    }

    const request = [
      "Проверь мой черновик сочинения ОГЭ-2027. Если черновик неполный, оцени написанное и укажи, чего пока не хватает.",
      "1. Проверь, отвечает ли тезис на точный вопрос задания.",
      "2. Сверь оба примера с исходным текстом. Проверь точность деталей и отдельно объясни, насколько каждое из двух пояснений связывает пример с тезисом.",
      "3. Проверь логику, связь вывода с вопросом и грамотность.",
      "4. Предложи до трёх самых важных правок. Сохрани мой стиль и не переписывай сочинение целиком.",
      "",
      `Задание ${variant}`,
      `Точная тема — ${theme}`,
      "",
      "Исходный текст «Синие стрелки»",
      passage,
      "",
      "Моё сочинение",
      draft.value,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(request);
      showAction("Скопировано. Можно вставить текст в чат для проверки.", "success");
    } catch {
      copyPayload.value = request;
      manualCopy.hidden = false;
      showAction("Автоматически скопировать не удалось. Скопируй выделенный текст вручную.", "error");
      copyPayload.focus();
      copyPayload.select();
    }
  });

  for (const form of document.querySelectorAll("[data-choice]")) {
    const feedback = form.querySelector("[role='status']");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const selected = form.querySelector("input:checked");
      feedback.textContent = selected ? selected.dataset.feedback : "Выбери один вариант.";
      feedback.dataset.kind = feedback.textContent.startsWith("Подходит") ? "success" : "error";
    });
    form.addEventListener("change", () => {
      feedback.textContent = "";
      delete feedback.dataset.kind;
    });
  }
}

function setupFilters() {
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const cards = [...document.querySelectorAll("[data-topics]")];
  const status = document.getElementById("filter-status");

  function applyFilter(active) {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === active));
    }

    let visible = 0;
    for (const card of cards) {
      card.hidden = active !== "all" && !card.dataset.topics.split(" ").includes(active);
      if (!card.hidden) {
        visible += 1;
      }
    }

    status.textContent = quantity(visible, { one: "произведение", few: "произведения", other: "произведений" });
  }

  applyFilter("all");
  for (const button of buttons) {
    button.addEventListener("click", () => applyFilter(button.dataset.filter));
  }
}

if (page === "razbor") {
  setupReview(activateVariant());
  setupAttempts();
} else if (page === "praktika") {
  setupPractice(activateVariant());
  setupAttempts();
} else if (page === "epizody") {
  setupFilters();
}
