"use client";

import Image from "next/image";
import { useState } from "react";
import sneaker from "../public/images/sneaker-step.webp";
import { LookCarousel } from "./look-carousel";
import { looks } from "./looks";

const examples = [
  {
    look: looks[0],
    tip: "К широким брюкам подойдут кеды с заметной подошвой.",
  },
  {
    look: looks[2],
    tip: "С длинной юбкой попробуйте низкие лоферы: они оставляют щиколотку открытой.",
  },
];

export function Lookbook({ webAppUrl }: { webAppUrl: string }) {
  const [selected, setSelected] = useState<(typeof looks)[number]>(looks[0]);

  return (
    <>
      <section className="collection" id="looks" aria-labelledby="looks-title" tabIndex={-1}>
        <LookCarousel selected={selected} onSelect={setSelected} />

        <section className="shell look-details" id="look-details" aria-labelledby="look-details-title" tabIndex={-1}>
          <div className="details-photo">
            <Image
              src={selected.image}
              alt={selected.alt}
              sizes="(max-width: 680px) min(62vw, 210px), 256px"
            />
          </div>
          <div className="details-copy">
            <h3 id="look-details-title">Состав образа</h3>
            <div aria-live="polite">
              <p className="details-name">{selected.name}</p>
              <p className="styling-note">{selected.note}</p>
              <ul className="garment-list">
                {selected.pieces.map((piece) => (
                  <li key={piece}>
                    <a href={webAppUrl}>
                      <span>{piece}</span>
                      <span aria-hidden="true">→</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <a className="primary-link primary-link-accent" href={webAppUrl}>Смотреть каталог</a>
          </div>
        </section>
      </section>

      <section className="editorial" id="style" aria-labelledby="style-title" tabIndex={-1}>
        <div className="shell editorial-inner">
          <div className="editorial-copy">
            <h2 id="style-title">Начните с <span>одной вещи</span></h2>
            <p>Возьмите за основу вещь, которая уже есть в гардеробе, и подберите к ней обувь.</p>
            <ul className="editorial-examples">
              {examples.map(({ look, tip }) => (
                <li key={look.number}>
                  <a href="#look-details" onClick={() => setSelected(look)}>{look.name}</a>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
          <Image
            className="editorial-art"
            src={sneaker}
            alt="Графическая иллюстрация кроссовка на толстой подошве в движении"
            sizes="(max-width: 680px) calc(100vw - 3rem), (max-width: 1480px) 49vw, 734px"
          />
        </div>
      </section>
    </>
  );
}
