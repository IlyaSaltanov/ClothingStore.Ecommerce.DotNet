import Image from "next/image";
import hero from "../public/images/city-stride.webp";
import parcel from "../public/images/stock-parcel.webp";
import { Lookbook } from "./lookbook";
import { webAppUrl } from "./web-app-url";

const sourcingSteps = [
  {
    title: "Закупаем в Китае",
    description: "Подбираем у поставщиков одежду и обувь для повседневного гардероба. Закупаем вещи партиями.",
  },
  {
    title: "Привозим в Россию",
    description: "Организуем перевозку и таможенное оформление до начала продаж.",
  },
  {
    title: "Продаём со склада",
    description: "Принимаем партию, учитываем остатки и выставляем приехавшие вещи на продажу.",
  },
];

const questions = [
  {
    title: "Нужно ли ждать посылку из Китая?",
    answer: "Нет. Мы привозим партии заранее, поэтому к моменту продажи вещи уже находятся в России.",
  },
  {
    title: "Где посмотреть цены, размеры и остатки?",
    answer: "На этой странице можно посмотреть примеры сочетаний и состав каждого образа. Цены, размеры и остатки по конкретным вещам здесь пока не отображаются.",
  },
  {
    title: "Как использовать подборки образов?",
    answer: "Выберите комплект и откройте его состав. Можно повторить сочетание целиком или взять за основу одну вещь и подобрать к ней то, что уже есть в гардеробе.",
  },
];

export default function Home() {
  return (
    <>
      <main>
        <section className="shell hero" aria-labelledby="hero-title">
          <h1 id="hero-title">
            <span>Одежда <br />из Китая{" "}</span>
            <span>в наличии</span>
          </h1>
          <div className="hero-copy">
            <p>Закупаем одежду и обувь в Китае, привозим в Россию и продаём с местного склада.</p>
            <a className="primary-link" href="#looks">Смотреть образы</a>
          </div>
          <Image
            className="hero-art"
            src={hero}
            alt=""
            sizes="(max-width: 680px) calc(100vw - 3rem), (max-width: 1480px) 49vw, 724px"
            preload
            fetchPriority="high"
          />
        </section>

        <section className="sourcing" id="sourcing" aria-labelledby="sourcing-title" tabIndex={-1}>
          <div className="shell sourcing-inner">
            <div className="sourcing-intro">
              <h2 className="section-heading" id="sourcing-title">От закупки <span>до продажи</span></h2>
              <Image
                className="sourcing-art"
                src={parcel}
                alt=""
                sizes="(max-width: 680px) calc((100vw - 3rem) * 0.75), (max-width: 1480px) 34vw, 448px"
              />
            </div>
            <ol className="sourcing-steps" role="list">
              {sourcingSteps.map((step, index) => (
                <li key={step.title}>
                  <span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Lookbook webAppUrl={webAppUrl} />

        <section className="shell faq" id="faq" aria-labelledby="faq-title" tabIndex={-1}>
          <h2 className="section-heading" id="faq-title">Вопросы <span>и ответы</span></h2>
          <div className="faq-list">
            {questions.map((question) => (
              <details key={question.title}>
                <summary>{question.title}</summary>
                <p>{question.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell">
          <div className="footer-inner">
            <div className="footer-brand">
              <a className="wordmark" href="#top" aria-label="ClothingStore — наверх страницы">
                Clothing<span>Store</span>
              </a>
              <p>Повседневная одежда и обувь из Китая</p>
            </div>
            <nav aria-labelledby="footer-sections">
              <h2 id="footer-sections">Разделы</h2>
              <ul className="footer-list" role="list">
                <li><a href="#sourcing">Как работаем</a></li>
                <li><a href="#looks">Готовые образы</a></li>
                <li><a href="#faq">Вопросы и ответы</a></li>
              </ul>
            </nav>
            <div>
              <h2>Покупателям</h2>
              <ul className="footer-list" role="list">
                <li>Доставка и оплата</li>
                <li>Обмен и возврат</li>
                <li>Таблица размеров</li>
              </ul>
            </div>
            <div>
              <h2>Контакты</h2>
              <ul className="footer-list" role="list">
                <li>Электронная почта</li>
                <li>Telegram</li>
                <li>ВКонтакте</li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <small>© ClothingStore</small>
            <ul className="footer-list" role="list">
              <li>Политика конфиденциальности</li>
              <li>Реквизиты</li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}
