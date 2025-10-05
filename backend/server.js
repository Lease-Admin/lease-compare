import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ limit: "100mb", extended: true }));

// Serve frontend files from /public
app.use(express.static(path.join(__dirname, "../public")));

app.post("/compare", async (req, res) => {
  try {
    const { text1, text2, clauses } = req.body;

    const prompt = `
You are an expert real estate lease analyst. Compare the following two lease agreements across these clauses:
${clauses.join(", ")}.

ONLY RETURN a JSON array in this exact format, nothing else:

[
  {
    "clause": "Clause name",
    "std_value": "Value from standard lease",
    "neg_value": "Value from negotiated lease",
    "deviation": "Numeric or descriptive deviation",
    "text_similarity": "Percentage similarity between texts",
    "risk": "Low / Medium / High",
    "explanation": "Short rationale for risk or deviation"
  }
]

STANDARD LEASE:
${text1.slice(0, 6000)}

NEGOTIATED LEASE:
${text2.slice(0, 6000)}
`;

    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0
      })
    });

    const data = await openaiResponse.json();
    let resultText = data.choices?.[0]?.message?.content || "No result from AI.";

    // Clean GPT response: remove ```json or ``` marks if present
    resultText = resultText.replace(/```json\s*|\s*```/g, "").trim();

    // Try parsing JSON
    let parsed;
    try {
      parsed = JSON.parse(resultText);
    } catch (err) {
      console.error("❌ Failed to parse GPT response:", err);
      parsed = [{ clause: "Error", explanation: resultText }];
    }

    res.json({ result: JSON.stringify(parsed) });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ error: "Lease comparison failed. Try again later." });
  }
});

app.listen(5000, () => {
  console.log("✅ Server running on http://localhost:5000");
});
