import { after, NextResponse } from "next/server";
import {
  completeWithGroq,
  transcribeAudioWithGroq,
  type ClarioLang,
  type ClarioMessage,
} from "@/lib/groq-ai";
import { extractPdfTextFromBuffer } from "@/lib/pdf-extract";
import {
  downloadWhatsAppMedia,
  extractIncomingMessages,
  getWhatsAppConfig,
  markMessageRead,
  sendLanguagePicker,
  sendReaction,
  sendWhatsAppText,
  verifyMetaSignature,
  type IncomingWhatsAppMessage,
  type WebhookPayload,
} from "@/lib/whatsapp";
import {
  claimMessageId,
  getSession,
  isRateLimited,
  saveSession,
  type WhatsAppSession,
} from "@/lib/whatsapp-store";

export const runtime = "nodejs";
export const maxDuration = 60;

type UserLang = Exclude<ClarioLang, "auto">;

const SUPPORTED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const COPY: Record<
  UserLang,
  {
    langSet: string;
    resetDone: string;
    rateLimited: string;
    mediaTooLarge: string;
    scannedPdf: string;
    encryptedPdf: string;
    badPdf: string;
    unsupportedDoc: string;
    unsupportedType: string;
    emptyVoice: string;
    genericError: string;
    footerTip: string;
  }
> = {
  hinglish: {
    langSet:
      "Done! Ab main aapko *Hinglish* mein samjhaunga. 👍\n\nKoi bhi lab report ka *photo* ya *PDF* bhejein, ya apna sawaal text ya *voice note* mein poochhein.",
    resetDone:
      "Purani chat clear kar di hai. 🧹\nAb aap nayi report (photo ya PDF) bhej sakte hain ya naya sawaal poochh sakte hain.",
    rateLimited:
      "Thoda ruk jaiye - aapne kaafi saare messages bhej diye hain. Kuch minutes baad phir try karein.",
    mediaTooLarge:
      "Yeh file thodi badi hai (10 MB se zyada). Kripya report ke page ki clear photo bhej dein.",
    scannedPdf:
      "Is PDF mein readable text nahi mila (yeh scanned photo lag rahi hai). Kripya report ke har page ka *clear phone photo* bhej dein - main abhi explain kar dunga! 📸",
    encryptedPdf:
      "Yeh PDF password-protected hai. Kripya password hata kar bhejein, ya report ke pages ka screenshot/photo bhej dein.",
    badPdf:
      "Yeh PDF open nahi ho pa rahi. Kripya dobara bhejein ya report ka clear photo bhej dein.",
    unsupportedDoc:
      "Abhi main sirf *PDF reports* aur *photos (JPG/PNG)* padh sakta hoon. Kripya PDF ya photo bhejein.",
    unsupportedType:
      "Main lab report ka *photo*, *PDF*, *voice note*, ya *text question* samajh sakta hoon. Kripya inmein se koi bhejein.",
    emptyVoice:
      "Aapka voice note theek se sunai nahi diya. Kripya thoda saaf bolkar dobara bhejein ya text mein likhein.",
    genericError:
      "Maaf kijiye, abhi thodi dikkat aa rahi hai. Kripya 1 minute baad dobara try karein.",
    footerTip:
      "\n\n_Koi follow-up sawaal poochhna ho toh text ya voice note bhejein. Language badalne ke liye *language* likhein._",
  },
  hindi: {
    langSet:
      "ठीक है! अब मैं आपको सरल *हिंदी* में समझाऊँगा। 👍\n\nकिसी भी लैब रिपोर्ट की *फ़ोटो* या *PDF* भेजें, या अपना सवाल टेक्स्ट या *वॉइस नोट* में पूछें।",
    resetDone:
      "पुरानी बातचीत हटा दी गई है। 🧹\nअब आप नई रिपोर्ट (फ़ोटो या PDF) भेज सकते हैं या नया सवाल पूछ सकते हैं।",
    rateLimited:
      "कृपया थोड़ा इंतज़ार करें - आपने बहुत सारे संदेश भेज दिए हैं। कुछ मिनट बाद फिर कोशिश करें।",
    mediaTooLarge:
      "यह फ़ाइल बहुत बड़ी है (10 MB से अधिक)। कृपया रिपोर्ट के पेज की साफ़ फ़ोटो भेज दें।",
    scannedPdf:
      "इस PDF में पढ़ा जाने वाला टेक्स्ट नहीं मिला (यह स्कैन की हुई फ़ोटो लगती है)। कृपया रिपोर्ट के हर पेज की *साफ़ फ़ोटो* भेज दें - मैं अभी समझा दूँगा! 📸",
    encryptedPdf:
      "यह PDF पासवर्ड से सुरक्षित है। कृपया बिना पासवर्ड वाली PDF या रिपोर्ट के पेज की फ़ोटो भेजें।",
    badPdf:
      "यह PDF खुल नहीं पाई। कृपया दोबारा भेजें या रिपोर्ट की साफ़ फ़ोटो भेजें।",
    unsupportedDoc:
      "अभी मैं केवल *PDF रिपोर्ट* और *फ़ोटो (JPG/PNG)* पढ़ सकता हूँ। कृपया PDF या फ़ोटो भेजें।",
    unsupportedType:
      "मैं लैब रिपोर्ट की *फ़ोटो*, *PDF*, *वॉइस नोट*, या *टेक्स्ट सवाल* समझ सकता हूँ। कृपया इनमें से कुछ भेजें।",
    emptyVoice:
      "आपका वॉइस नोट ठीक से सुनाई नहीं दिया। कृपया साफ़ आवाज़ में दोबारा भेजें या टेक्स्ट में लिखें।",
    genericError:
      "क्षमा करें, अभी कुछ तकनीकी समस्या आ रही है। कृपया 1 मिनट बाद दोबारा कोशिश करें।",
    footerTip:
      "\n\n_कोई और सवाल हो तो टेक्स्ट या वॉइस नोट भेजें। भाषा बदलने के लिए *language* लिखें।_",
  },
  english: {
    langSet:
      "Got it! I will reply in simple *English*. 👍\n\nSend a *photo* or *PDF* of any lab report, or ask a question by text or *voice note*.",
    resetDone:
      "Cleared our earlier chat. 🧹\nYou can now send a new report (photo or PDF) or ask a fresh question.",
    rateLimited:
      "You've sent quite a few messages in a short time. Please wait a few minutes and try again.",
    mediaTooLarge:
      "This file is larger than 10 MB. Please send a clear photo of the report pages instead.",
    scannedPdf:
      "I couldn't find readable text in this PDF (it looks like a scanned image). Please send a *clear phone photo* of each page and I'll explain it right away! 📸",
    encryptedPdf:
      "This PDF is password-protected. Please send an unlocked copy or screenshots/photos of the pages.",
    badPdf:
      "I couldn't open that PDF. Please try sending it again or share a clear photo of the report.",
    unsupportedDoc:
      "Right now I can only read *PDF reports* and *photos (JPG/PNG)*. Please send a PDF or photo.",
    unsupportedType:
      "I can help with lab report *photos*, *PDFs*, *voice notes*, and *text questions*. Please send one of those.",
    emptyVoice:
      "I couldn't clearly hear that voice note. Please try recording it again in a quiet spot, or type your question.",
    genericError:
      "Sorry, something went wrong on my end. Please try again in a minute.",
    footerTip:
      "\n\n_Ask any follow-up by text or voice note. Type *language* anytime to switch languages._",
  },
};

function parseLanguageCommand(text: string): UserLang | "picker" | null {
  const lower = text.trim().toLowerCase();
  if (lower === "language" || lower === "lang" || lower === "bhasha" || lower === "भाषा") {
    return "picker";
  }
  if (lower === "hinglish") return "hinglish";
  if (lower === "hindi" || lower === "हिंदी" || lower === "हिन्दी") return "hindi";
  if (lower === "english") return "english";
  return null;
}

function isGreetingOrHelp(text: string): boolean {
  const lower = text.trim().toLowerCase().replace(/[!?.]+$/g, "");
  return [
    "hi",
    "hii",
    "hello",
    "hey",
    "namaste",
    "namaskar",
    "start",
    "help",
    "menu",
    "hi clarioai",
    "hello clarioai",
  ].includes(lower);
}

function isResetCommand(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return ["reset", "new", "clear", "new report", "naya"].includes(lower);
}

async function handleIncomingMessage(msg: IncomingWhatsAppMessage) {
  const claimed = await claimMessageId(msg.id);
  if (!claimed) return;

  const from = msg.from;
  await markMessageRead(msg.id);

  const session = await getSession(from);
  const copy = COPY[session.language];

  // 1. Handle interactive button replies (language selection)
  if (msg.type === "interactive") {
    const replyId = msg.interactive?.button_reply?.id ?? msg.interactive?.list_reply?.id ?? "";
    const langMap: Record<string, UserLang> = {
      lang_hinglish: "hinglish",
      lang_hindi: "hindi",
      lang_english: "english",
    };
    const chosen = langMap[replyId];
    if (chosen) {
      session.language = chosen;
      session.welcomed = true;
      await saveSession(session);
      await sendWhatsAppText(from, COPY[chosen].langSet);
      return;
    }
  }

  // 2. Rate limiting (protects Groq quota from abuse)
  if (isRateLimited(from)) {
    await sendWhatsAppText(from, copy.rateLimited);
    return;
  }

  // 3. Handle text commands & greetings
  if (msg.type === "text") {
    const body = (msg.text?.body ?? "").trim();
    if (!body) return;

    const langCmd = parseLanguageCommand(body);
    if (langCmd === "picker") {
      session.welcomed = true;
      await saveSession(session);
      await sendLanguagePicker(from, "Choose your preferred language for *ClarioAI*:");
      return;
    }
    if (langCmd) {
      session.language = langCmd;
      session.welcomed = true;
      await saveSession(session);
      await sendWhatsAppText(from, COPY[langCmd].langSet);
      return;
    }

    if (isResetCommand(body)) {
      session.history = [];
      session.welcomed = true;
      await saveSession(session);
      await sendWhatsAppText(from, copy.resetDone);
      return;
    }

    if (isGreetingOrHelp(body)) {
      session.welcomed = true;
      await saveSession(session);
      await sendLanguagePicker(from);
      return;
    }
  }

  // 4. Process medical content (text, photo, PDF, or voice note)
  await sendReaction(from, msg.id, "👀");

  try {
    let reply = "";
    let historyUserEntry = "";
    let isReport = false;

    if (msg.type === "text") {
      const userText = (msg.text?.body ?? "").trim();
      const groqMessages: ClarioMessage[] = [
        ...session.history.map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: userText },
      ];
      reply = await completeWithGroq({
        language: session.language,
        channel: "whatsapp",
        messages: groqMessages,
      });
      historyUserEntry = userText;
    } else if (msg.type === "image" && msg.image?.id) {
      isReport = true;
      const media = await downloadWhatsAppMedia(msg.image.id);
      const mime = media.mimeType.split(";")[0].trim().toLowerCase();
      if (!SUPPORTED_IMAGE_MIMES.has(mime)) {
        await sendWhatsAppText(from, copy.unsupportedDoc);
        return;
      }

      const b64 = Buffer.from(media.bytes).toString("base64");
      const caption = msg.image.caption?.trim();
      const prompt =
        caption || "Please read this lab report photo and explain the important values simply.";

      const groqMessages: ClarioMessage[] = [
        ...session.history.slice(-4).map((h) => ({ role: h.role, content: h.content })),
        {
          role: "user",
          content: prompt,
          images: [{ mime, data: b64 }],
        },
      ];

      reply = await completeWithGroq({
        language: session.language,
        channel: "whatsapp",
        messages: groqMessages,
      });
      historyUserEntry = caption
        ? `[User sent a lab report photo with caption: "${caption}"]`
        : "[User sent a lab report photo]";
    } else if (msg.type === "document" && msg.document?.id) {
      const docMime = (msg.document.mime_type ?? "").toLowerCase();
      const filename = msg.document.filename ?? "report.pdf";
      if (!docMime.includes("pdf") && !filename.toLowerCase().endsWith(".pdf")) {
        await sendWhatsAppText(from, copy.unsupportedDoc);
        return;
      }

      isReport = true;
      const media = await downloadWhatsAppMedia(msg.document.id);
      let extracted;
      try {
        extracted = await extractPdfTextFromBuffer(media.bytes);
      } catch (pdfErr) {
        const code = pdfErr instanceof Error ? pdfErr.message : "";
        if (code === "ENCRYPTED_PDF") {
          await sendWhatsAppText(from, copy.encryptedPdf);
        } else {
          await sendWhatsAppText(from, copy.badPdf);
        }
        return;
      }

      if (!extracted.hasText) {
        await sendWhatsAppText(from, copy.scannedPdf);
        return;
      }

      const caption = msg.document.caption?.trim();
      const userPrompt = [
        caption ? `User note: ${caption}` : "Please explain this PDF lab report simply.",
        `Extracted PDF report text (${extracted.totalPages} page(s)):`,
        extracted.text,
      ].join("\n\n");

      const groqMessages: ClarioMessage[] = [
        ...session.history.slice(-4).map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: userPrompt },
      ];

      reply = await completeWithGroq({
        language: session.language,
        channel: "whatsapp",
        messages: groqMessages,
      });
      historyUserEntry = `[User sent PDF report "${filename}". Key extracted text excerpt: ${extracted.text.slice(0, 1500)}]`;
    } else if (msg.type === "audio" && msg.audio?.id) {
      const media = await downloadWhatsAppMedia(msg.audio.id);
      const transcript = await transcribeAudioWithGroq(media.bytes, media.mimeType, "voice.ogg");

      if (!transcript) {
        await sendWhatsAppText(from, copy.emptyVoice);
        return;
      }

      const groqMessages: ClarioMessage[] = [
        ...session.history.map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: transcript },
      ];

      const answer = await completeWithGroq({
        language: session.language,
        channel: "whatsapp",
        messages: groqMessages,
      });

      reply = `🎙️ _"${transcript}"_\n\n${answer}`;
      historyUserEntry = `[Voice note]: ${transcript}`;
    } else {
      await sendWhatsAppText(from, copy.unsupportedType);
      return;
    }

    const updatedSession: WhatsAppSession = {
      ...session,
      welcomed: true,
      report_count: session.report_count + (isReport ? 1 : 0),
      history: [
        ...session.history,
        { role: "user", content: historyUserEntry },
        { role: "assistant", content: reply },
      ],
    };
    await saveSession(updatedSession);

    const finalMessage = isReport ? `${reply}${copy.footerTip}` : reply;
    await sendWhatsAppText(from, finalMessage);
    await sendReaction(from, msg.id, "✅");
  } catch (err) {
    const msgText = err instanceof Error ? err.message : "";
    console.error("[ClarioAI WhatsApp webhook error]", msgText);
    if (msgText === "MEDIA_TOO_LARGE") {
      await sendWhatsAppText(from, copy.mediaTooLarge);
    } else {
      await sendWhatsAppText(from, copy.genericError);
    }
  }
}

/**
 * Meta WhatsApp Cloud API Webhook Verification (GET)
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const { verifyToken } = getWhatsAppConfig();
  if (!verifyToken) {
    return NextResponse.json(
      { error: "WHATSAPP_VERIFY_TOKEN is not configured." },
      { status: 503 },
    );
  }

  if (mode === "subscribe" && token === verifyToken && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

/**
 * Meta WhatsApp Cloud API Incoming Messages (POST)
 * Responds 200 OK immediately so Meta never retries, and processes replies via Next.js `after()`.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const { appSecret } = getWhatsAppConfig();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, signature, appSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: WebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const messages = extractIncomingMessages(payload);
  if (messages.length > 0) {
    after(async () => {
      for (const message of messages) {
        await handleIncomingMessage(message);
      }
    });
  }

  return NextResponse.json({ status: "ok" }, { status: 200 });
}
