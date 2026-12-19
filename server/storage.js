import mongoose from "mongoose";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import net from "node:net";
import crypto from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";
import yauzl from "yauzl";
import { Asset } from "./models.js";
import { encrypt, decrypt, fail } from "./security.js";
const MB = 1024 * 1024;
async function validateDocxArchive(buffer) {
  await new Promise((resolve, reject) => {
    yauzl.fromBuffer(
      buffer,
      { lazyEntries: true, validateEntrySizes: true },
      (error, zip) => {
        if (error) return reject(fail(400, "Invalid DOCX archive."));
        let total = 0,
          entries = 0,
          hasDocument = false,
          stopped = false;
        const stop = () => {
          if (stopped) return;
          stopped = true;
          zip.close();
          reject(
            fail(
              400,
              "This DOCX is damaged or too complex. Export it as a PDF.",
            ),
          );
        };
        zip.on("error", stop);
        zip.on("entry", (entry) => {
          if (stopped) return;
          if (
            ++entries > 1000 ||
            entry.uncompressedSize > 15 * MB ||
            entry.generalPurposeBitFlag & 1
          )
            return stop();
          if (entry.fileName === "word/document.xml") hasDocument = true;
          if (entry.fileName.endsWith("/")) return zip.readEntry();
          zip.openReadStream(entry, (err, stream) => {
            if (err) return stop();
            stream.on("data", (chunk) => {
              total += chunk.length;
              if (total > 30 * MB) {
                stream.destroy();
                stop();
              }
            });
            stream.on("error", stop);
            stream.on("end", () => {
              if (!stopped) zip.readEntry();
            });
          });
        });
        zip.on("end", () => (hasDocument ? resolve() : stop()));
        zip.readEntry();
      },
    );
  });
}
export async function scan(buffer, config) {
  if (config.scannerUrl) {
    if (!config.scannerSecret || config.scannerSecret.length < 32)
      throw fail(503, "Document scanning is unavailable.");
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = crypto.randomBytes(16).toString("hex");
    const digest = crypto.createHash("sha256").update(buffer).digest("hex");
    const authorization = crypto
      .createHmac("sha256", config.scannerSecret)
      .update(`auth.${timestamp}.${nonce}`)
      .digest("hex");
    const signature = crypto
      .createHmac("sha256", config.scannerSecret)
      .update(`${timestamp}.${nonce}.${digest}`)
      .digest("hex");
    let response;
    try {
      response = await fetch(`${config.scannerUrl}/scan`, {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          "content-length": String(buffer.length),
          "x-scan-timestamp": timestamp,
          "x-scan-nonce": nonce,
          "x-scan-authorization": authorization,
          "x-scan-signature": signature,
        },
        body: buffer,
        signal: AbortSignal.timeout(90000),
      });
    } catch {
      throw fail(503, "Document scanning is unavailable. Please try again.");
    }
    if (response.ok) return;
    if (response.status === 422)
      throw fail(422, "The uploaded file failed the security scan.");
    throw fail(503, "Document scanning is unavailable. Please try again.");
  }
  if (!config.clamHost) {
    if (config.production) throw fail(503, "Document scanning is unavailable.");
    return;
  }
  await new Promise((resolve, reject) => {
    const socket = net.createConnection({
      host: config.clamHost,
      port: config.clamPort,
    });
    let response = "";
    socket.setTimeout(30000);
    socket.on("timeout", () => socket.destroy(new Error("Scanner timed out")));
    socket.on("error", () =>
      reject(fail(503, "Document scanning is unavailable. Please try again.")),
    );
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < buffer.length; i += 65536) {
        const chunk = buffer.subarray(i, i + 65536);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (chunk) => {
      response += chunk.toString();
    });
    socket.on("end", () =>
      response.includes("stream: OK")
        ? resolve()
        : reject(fail(422, "The uploaded file failed the security scan.")),
    );
  });
}
export async function prepareUpload(file, kind, config) {
  if (!file) throw fail(400, `Please select a ${kind} file.`);
  const limits = {
    photo: 2,
    aadhaar: 1,
    cover: 5,
    news: 10,
    logo: 2,
    governmentQr: 2,
  };
  if (file.size > limits[kind] * MB)
    throw fail(400, `${kind} must be no larger than ${limits[kind]} MB.`);
  if (file.buffer.subarray(0, 2).toString() === "PK") {
    if (kind !== "news") throw fail(400, "Archive files are not allowed here.");
    await validateDocxArchive(file.buffer);
  }
  let type;
  try {
    type = await fileTypeFromBuffer(file.buffer);
  } catch {
    throw fail(400, "This file is damaged or unsupported.");
  }
  const images = ["image/jpeg", "image/png", "image/webp"];
  const allowed =
    kind === "news"
      ? [
          ...images,
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ]
      : kind === "aadhaar"
        ? [...images, "application/pdf"]
        : images;
  if (!type || !allowed.includes(type.mime))
    throw fail(
      400,
      "Unsupported file. Use JPEG, PNG or WebP; PDF is accepted for Aadhaar, and PDF/DOCX for news.",
    );
  await scan(file.buffer, config);
  let buffer = file.buffer,
    mime = type.mime,
    html;
  if (images.includes(mime)) {
    const img = sharp(buffer, {
      limitInputPixels: 25000000,
      failOn: "warning",
    }).rotate();
    let metadata;
    try {
      metadata = await img.metadata();
    } catch {
      throw fail(
        400,
        "The image is damaged or exceeds the 25 megapixel limit.",
      );
    }
    const rotated = [5, 6, 7, 8].includes(metadata.orientation);
    const width = rotated ? metadata.height : metadata.width,
      height = rotated ? metadata.width : metadata.height;
    const ratio = width / height;
    if (kind === "cover" && (width < 800 || Math.abs(ratio - 16 / 9) > 0.04))
      throw fail(
        400,
        "News covers must be 16:9 and at least 800 pixels wide (recommended 1600 × 900).",
      );
    if (
      kind === "photo" &&
      (width < 300 || height < 400 || Math.abs(ratio - 3 / 4) > 0.04)
    )
      throw fail(
        400,
        "Use a portrait photo in 3:4 ratio, at least 300 × 400 pixels.",
      );
    try {
      buffer = await img
        .resize({
          width: kind === "photo" ? 600 : 1800,
          withoutEnlargement: true,
        })
        .webp({ quality: 88 })
        .toBuffer();
    } catch {
      throw fail(
        400,
        "This image could not be processed. Export it as a new JPEG or PNG.",
      );
    }
    mime = "image/webp";
  }
  if (mime.includes("wordprocessingml")) {
    const converted = await mammoth.convertToHtml(
      { buffer },
      {
        externalFileAccess: false,
        convertImage: mammoth.images.imgElement(() =>
          Promise.resolve({ src: "" }),
        ),
      },
    );
    html = sanitizeHtml(converted.value, {
      allowedTags: [
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "strong",
        "em",
        "ul",
        "ol",
        "li",
        "blockquote",
        "table",
        "thead",
        "tbody",
        "tr",
        "td",
        "th",
        "br",
        "a",
      ],
      allowedAttributes: { a: ["href", "title"] },
      allowedSchemes: ["https", "http"],
      allowProtocolRelative: false,
    });
    if (!html.trim())
      throw fail(
        400,
        "This DOCX has no readable text. Upload a PDF for image-based layouts.",
      );
  }
  return { buffer, mime, html, originalName: file.originalname.slice(0, 180) };
}
export async function saveAsset(prepared, kind, owner, config) {
  const encrypted = kind === "aadhaar";
  const asset = new Asset({
    kind,
    owner,
    mime: prepared.mime,
    encrypted,
    originalName: encrypted ? "identity-document" : prepared.originalName,
  });
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db);
  const content = encrypted
    ? encrypt(prepared.buffer, config.encryptionKey)
    : prepared.buffer;
  await pipeline(
    Readable.from(content),
    bucket.openUploadStreamWithId(asset._id, String(asset._id)),
  );
  try {
    await asset.save();
  } catch (e) {
    await bucket.delete(asset._id);
    throw e;
  }
  return asset._id;
}
export async function readAsset(asset, config) {
  const chunks = [],
    bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db);
  for await (const chunk of bucket.openDownloadStream(asset._id))
    chunks.push(chunk);
  const data = Buffer.concat(chunks);
  return asset.encrypted ? decrypt(data, config.encryptionKey) : data;
}
export async function removeAsset(id) {
  if (!id) return;
  await new mongoose.mongo.GridFSBucket(mongoose.connection.db)
    .delete(new mongoose.Types.ObjectId(String(id)))
    .catch(() => {});
  await Asset.deleteOne({ _id: id });
}
