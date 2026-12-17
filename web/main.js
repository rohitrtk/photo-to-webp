import JSZip from "jszip";

const input = document.querySelector("#files");
const dropZone = document.querySelector("#drop-zone");
const quality = document.querySelector("#quality");
const qualityValue = document.querySelector("#quality-value");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const downloadAll = document.querySelector("#download-all");

let busy = false;
let converted = [];

quality.addEventListener("input", () => {
  qualityValue.value = quality.value;
});

function size(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function clearResults() {
  for (const result of converted) {
    URL.revokeObjectURL(result.url);
  }

  converted = [];
  results.replaceChildren();
  downloadAll.disabled = true;
}

function uniqueName(original, usedNames) {
  const base = original.replace(/\.[^.]+$/, "") || "photo";
  let name = `${base}.webp`;
  let suffix = 2;

  while (usedNames.has(name.toLowerCase())) {
    name = `${base}-${suffix++}.webp`;
  }

  usedNames.add(name.toLowerCase());
  return name;
}

function convertFile(file, selectedQuality) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.js", import.meta.url), {
      type: "module",
    });

    worker.onmessage = ({ data }) => {
      worker.terminate();

      if (data.error) {
        reject(new Error(data.error));
      } else {
        resolve(data.bytes);
      }
    };

    worker.onerror = () => {
      worker.terminate();
      reject(new Error("Conversion worker failed."));
    };

    worker.postMessage({ file, quality: selectedQuality });
  });
}

async function processFiles(fileList) {
  if (busy || fileList.length === 0) return;

  busy = true;
  input.disabled = true;
  quality.disabled = true;
  clearResults();

  const files = Array.from(fileList);
  const selectedQuality = Number(quality.value);
  const usedNames = new Set();

  try {
    for (const [index, file] of files.entries()) {
      status.textContent = `Converting ${index + 1} of ${files.length}: ${file.name}`;

      const item = document.createElement("li");
      results.append(item);

      try {
        if (!/\.(jpe?g|png)$/i.test(file.name)) {
          throw new Error("Only JPEG and PNG files are supported.");
        }

        if (file.size > 20 * 1024 * 1024) {
          throw new Error("The file exceeds the 20 MB limit.");
        }

        const bytes = await convertFile(file, selectedQuality);
        const blob = new Blob([bytes], { type: "image/webp" });
        const name = uniqueName(file.name, usedNames);
        const url = URL.createObjectURL(blob);

        converted.push({ name, blob, url });

        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.textContent = `Download ${name}`;

        item.append(link, ` — ${size(file.size)} → ${size(blob.size)}`);
      } catch (error) {
        item.textContent = `${file.name}: ${error.message}`;
      }
    }

    status.textContent = `Finished: ${converted.length} of ${files.length} converted.`;
  } finally {
    busy = false;
    input.disabled = false;
    quality.disabled = false;
    input.value = "";
    downloadAll.disabled = converted.length === 0;
  }
}

input.addEventListener("change", () => {
  void processFiles(input.files);
});

window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => event.preventDefault());

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  if (!busy) dropZone.classList.add("dragging");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  void processFiles(event.dataTransfer.files);
});

downloadAll.addEventListener("click", async () => {
  if (busy || converted.length === 0) return;

  busy = true;
  input.disabled = true;
  downloadAll.disabled = true;
  status.textContent = "Creating ZIP…";

  try {
    const zip = new JSZip();

    for (const { name, blob } of converted) {
      zip.file(name, blob);
    }

    const blob = await zip.generateAsync({
      type: "blob",
      compression: "STORE",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "converted-photos.zip";
    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = "ZIP download ready.";
  } catch (error) {
    status.textContent = `ZIP failed: ${error.message}`;
  } finally {
    busy = false;
    input.disabled = false;
    downloadAll.disabled = converted.length === 0;
  }
});
