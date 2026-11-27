const colors: Record<string, string> = {
  белый: "#fff", бело: "#fff", молочный: "#f4ebd9", молочно: "#f4ebd9",
  черный: "#25262a", черно: "#25262a", серый: "#94969e", серо: "#94969e",
  графитовый: "#42444c", графитово: "#42444c", бежевый: "#d8bd9c", бежево: "#d8bd9c",
  синий: "#244c9f", сине: "#244c9f", голубой: "#8bb9db", голубо: "#8bb9db",
  зеленый: "#43704d", зелено: "#43704d", оливковый: "#73774e", оливково: "#73774e",
  коричневый: "#775443", коричнево: "#775443", песочный: "#ccb083", песочно: "#ccb083",
  бордовый: "#79324a", бордово: "#79324a", красный: "#c13a40", красно: "#c13a40",
  розовый: "#db93ac", розово: "#db93ac", фиолетовый: "#78539d", фиолетово: "#78539d",
  желтый: "#edc651", желто: "#edc651", оранжевый: "#dc783f", оранжево: "#dc783f",
  терракотовый: "#b75c45", терракотово: "#b75c45",
  "темно-синий": "#27344e", "светло-серый": "#c8c9ce",
};

export function catalogSwatch(label: string) {
  const color = label.trim().toLocaleLowerCase("ru").replaceAll("ё", "е").replace(/[–—]/g, "-").replace(/\s*-\s*/g, "-");
  if (Object.hasOwn(colors, color)) return colors[color];
  const [first, second, ...rest] = color.split("-");
  if (!rest.length && Object.hasOwn(colors, first) && Object.hasOwn(colors, second)) {
    return `linear-gradient(135deg, ${colors[first]} 50%, ${colors[second]} 50%)`;
  }
  return "#d8d9dd";
}
