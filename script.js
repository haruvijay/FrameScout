const form = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-input");
const searchButton = document.querySelector("#search-button");
const statusRegion = document.querySelector("#status");
const resultsSummary = document.querySelector("#results-summary");
const resultsGrid = document.querySelector("#results-grid");

function showStatus(message, kind) {
  statusRegion.replaceChildren();
  statusRegion.hidden = false;

  const symbol = document.createElement("span");
  symbol.className = `status-symbol status-symbol-${kind}`;
  symbol.setAttribute("aria-hidden", "true");

  if (kind === "loading") {
    symbol.classList.add("status-symbol-loading");
  } else if (kind === "idle") {
    symbol.textContent = "✳";
  } else if (kind === "error") {
    symbol.textContent = "!";
  } else {
    symbol.textContent = "⌕";
  }

  const text = document.createElement("p");
  text.textContent = message;
  statusRegion.append(symbol, text);
}

function createImageCard(item) {
  const title = item.title.replace(/^File:/i, "").replace(/_/g, " ");
  const imageInfo = item.imageinfo[0];
  const imageUrl = imageInfo.thumburl || imageInfo.url;
  const fileUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`;

  const card = document.createElement("article");
  card.className = "image-card";

  const link = document.createElement("a");
  link.className = "image-link";
  link.href = fileUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `${title} on Wikimedia Commons`);

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = title;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => {
    image.remove();
    link.classList.add("image-fallback");
    link.textContent = "Image preview unavailable";
  }, { once: true });

  const copy = document.createElement("div");
  copy.className = "card-copy";

  const heading = document.createElement("h2");
  heading.textContent = title;

  const source = document.createElement("p");
  source.className = "card-source";
  source.textContent = "Wikimedia Commons";

  link.append(image);
  copy.append(heading, source);
  card.append(link, copy);
  return card;
}

function getImageItems(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Unexpected response from Wikimedia Commons");
  }

  if (data.query === undefined && Object.prototype.hasOwnProperty.call(data, "batchcomplete")) {
    return [];
  }

  if (!data.query || typeof data.query !== "object") {
    throw new Error("Unexpected response from Wikimedia Commons");
  }

  if (data.query.pages === undefined) {
    return [];
  }

  if (!data.query.pages || typeof data.query.pages !== "object") {
    throw new Error("Unexpected image results from Wikimedia Commons");
  }

  return Object.values(data.query.pages).filter((page) =>
    page && Array.isArray(page.imageinfo) && page.imageinfo.length > 0 &&
    page.imageinfo[0] && typeof page.imageinfo[0] === "object" &&
    (page.imageinfo[0].thumburl || page.imageinfo[0].url)
  );
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const searchTerm = searchInput.value.trim();

  if (!searchTerm) {
    searchInput.focus();
    return;
  }

  resultsGrid.replaceChildren();
  resultsSummary.textContent = "";
  searchButton.disabled = true;
  showStatus("Searching Wikimedia Commons…", "loading");

  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: searchTerm,
    gsrnamespace: "6",
    gsrlimit: "24",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "800",
    origin: "*",
  });

  try {
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (!response.ok) throw new Error(response.status);

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.info || "Wikimedia Commons returned an error");
    }

    const items = getImageItems(data);
    if (items.length === 0) {
      showStatus("No results for that word. Try another search.", "empty");
      return;
    }

    const cards = items.map(createImageCard);
    resultsGrid.replaceChildren(...cards);
    resultsSummary.textContent = `Showing ${items.length} results for “${searchTerm}”`;
    statusRegion.replaceChildren();
    statusRegion.hidden = true;
  } catch (error) {
    console.error("FrameScout search failed:", error);
    showStatus("Something went wrong. Please try again.", "error");
  } finally {
    searchButton.disabled = false;
  }
});
