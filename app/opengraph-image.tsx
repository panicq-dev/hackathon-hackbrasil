import { ImageResponse } from "next/og";

export const alt = "iTeach: avaliações de Matemática com IA que descobrem por que o aluno errou";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #EBF5FF 0%, #D1F2D9 100%)",
          color: "#0A2E4A",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 900, color: "#1D63ED" }}>iTeach</div>
        <div style={{ fontSize: 52, fontWeight: 800, marginTop: 24, lineHeight: 1.15 }}>
          Avaliações de Matemática com IA que descobrem por que o aluno errou
        </div>
        <div style={{ fontSize: 30, marginTop: 32, color: "#4A6B85" }}>
          Diagnóstico de lacunas de aprendizagem alinhado à BNCC · HackBrasil 2026
        </div>
      </div>
    ),
    size,
  );
}
