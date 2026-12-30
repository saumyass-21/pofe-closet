import { useEffect, useState } from "react";
import { COLOURS, describe } from "./outfitLogic.js";

// shows the colour read from the photo and lets the person correct it
export default function ColourPick({ blob, value, onChange }) {
  const [seen, setSeen] = useState("");

  useEffect(() => {
    let live = true;
    createImageBitmap(blob).then((bitmap) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 96;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, 96, 96);
      if (live) setSeen(describe(context.getImageData(0, 0, 96, 96).data).main);
    }).catch(() => {});
    return () => { live = false; };
  }, [blob]);

  return (
    <select aria-label="Colour" value={value || seen} onChange={(e) => onChange(e.target.value)}>
      {COLOURS.map((name) => <option key={name}>{name}</option>)}
    </select>
  );
}
