import fs from "fs";
import path from "path";

export default function Home() {
  const filePath = path.join(process.cwd(), "public", "index.html");

  const html = fs.readFileSync(filePath, "utf8");

  return (
    <iframe
      src="/index.html"
      style={{
        width: "100%",
        height: "100vh",
        border: "none",
        
      }}
      title="Lintel"
    />
  );
}