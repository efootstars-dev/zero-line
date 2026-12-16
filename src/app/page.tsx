import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

type ProductItem = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  price_cents: number;
  currency: string;
  page_count: number | null;
  cover_url?: string | null;
};

const FALLBACK_BOOKS: ProductItem[] = [
  {
    id: "book-1",
    slug: "zero-line-manual-execucao",
    title: "ZERO LINE: Estrutura de Mercado e Execução",
    subtitle: "Leitura de contexto, liquidez e tomada de decisão sem ruído.",
    description:
      "Manual completo para estudar estrutura de mercado, zonas de referência e disciplina operacional com método objetivo.",
    price_cents: 19700,
    currency: "BRL",
    page_count: 140,
    cover_url: null,
  },
  {
    id: "book-2",
    slug: "gestao-de-risco-assimetria",
    title: "Gestão de Risco e Assimetria Operacional",
    subtitle: "Dimensionamento de posição, invalidação e preservação de capital.",
    description:
      "Aprenda a estruturar risco por operação, controlar rebaixamentos e manter consistência estatística no longo prazo.",
    price_cents: 14700,
    currency: "BRL",
    page_count: 98,
    cover_url: null,
  },
  {
    id: "book-3",
    slug: "caderno-de-estudos-sessoes",
    title: "Caderno de Estudos e Revisão de Sessões",
    subtitle: "Guia prático de registro, revisão de trades e evolução técnica.",
    description:
      "Estruture sua rotina diária de estudo e revisão com checklists claros para transformar observação em consistência.",
    price_cents: 9700,
    currency: "BRL",
    page_count: 76,
    cover_url: null,
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: products } = await supabase
    .from("products")
    .select("id, slug, title, subtitle, description, price_cents, currency, page_count")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  const catalog: ProductItem[] =
    products && products.length > 0 ? (products as ProductItem[]) : FALLBACK_BOOKS;

  const featuredBook = catalog[0];
  const stripePaymentLink = process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "/login";

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col justify-between">
      {/* Cabeçalho com Logo */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="ZERO LINE"
              className="h-9 w-auto object-contain"
            />
          </Link>

          <nav className="flex items-center gap-6 text-sm">
            <a
              href="#vitrine-livros"
              className="hidden text-slate-300 transition hover:text-white sm:inline"
            >
              Livros
            </a>
            <a
              href="#como-funciona"
              className="hidden text-slate-300 transition hover:text-white sm:inline"
            >
              Como funciona
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="rounded-md bg-gold px-4 py-2 font-medium text-obsidian transition hover:bg-goldLight"
              >
                Área do Aluno
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-slate-300 transition hover:text-white"
                >
                  Entrar
                </Link>
                <a
                  href="#vitrine-livros"
                  className="rounded-md bg-gold px-4 py-2 font-medium text-obsidian transition hover:bg-goldLight"
                >
                  Ver Livros
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 py-14 space-y-20">
        {/* Hero da Plataforma de Ensino e Livros */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-emeraldAccent">
              Plataforma de Ensino • Livros &amp; Guias Técnicos
            </p>

            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Estudo técnico e livros práticos para evoluir com método.
            </h1>

            <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
              Acesse materiais didáticos diretos ao ponto, estude no seu ritmo e
              acompanhe seus conteúdos na área do aluno após a compra.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#vitrine-livros"
                className="rounded-md bg-gold px-6 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
              >
                Explorar Catálogo de Livros
              </a>

              <Link
                href={user ? "/dashboard" : "/login"}
                className="rounded-md border border-white/15 bg-surfaceElevated px-6 py-3 text-sm font-medium text-slate-200 transition hover:border-gold/50 hover:text-white"
              >
                {user ? "Ir para o Dashboard" : "Acessar Área do Aluno"}
              </Link>
            </div>
          </div>

          {/* Destaque do Livro Principal */}
          {featuredBook && (
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-gold/30 bg-surface p-6 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="font-mono text-xs uppercase tracking-wider text-gold">
                    Livro em Destaque
                  </span>
                  {featuredBook.page_count ? (
                    <span className="font-mono text-xs text-slate-400">
                      {featuredBook.page_count} páginas
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 flex h-44 flex-col justify-between rounded-lg border border-white/10 bg-surfaceElevated p-5">
                  <img
                    src="/logo.png"
                    alt="ZERO LINE"
                    className="h-6 w-fit object-contain opacity-90"
                  />
                  <div>
                    <h2 className="text-xl font-semibold text-white">
                      {featuredBook.title}
                    </h2>
                    {featuredBook.subtitle && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                        {featuredBook.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <div>
                    <span className="block text-xs text-slate-400">Investimento</span>
                    <span className="text-xl font-semibold text-white">
                      {formatCurrency(featuredBook.price_cents, featuredBook.currency)}
                    </span>
                  </div>

                  <a
                    href={stripePaymentLink}
                    className="rounded-md bg-gold px-5 py-2.5 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                  >
                    Comprar Livro
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Vitrine de Livros */}
        <section id="vitrine-livros" className="space-y-8 border-t border-white/10 pt-14">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-gold">
                Vitrine de Livros
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
                Escolha o material ideal para o seu estudo
              </h2>
            </div>
            <p className="max-w-md text-sm text-slate-400">
              {products && products.length > 0
                ? `${catalog.length} título(s) disponível(is) na plataforma.`
                : "Prévia da vitrine — cadastre seus livros na tabela products do Supabase para atualizar em tempo real."}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {catalog.map((book, index) => (
              <article
                key={book.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-surface p-6 transition hover:border-gold/40"
              >
                <div className="space-y-4">
                  {/* Capa visual do livro */}
                  <div className="flex h-40 flex-col justify-between rounded-lg border border-white/10 bg-surfaceElevated p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-gold">
                        Livro 0{index + 1}
                      </span>
                      {book.page_count ? (
                        <span className="font-mono text-[11px] text-slate-400">
                          {book.page_count} pág.
                        </span>
                      ) : null}
                    </div>

                    <p className="line-clamp-2 text-base font-semibold text-white">
                      {book.title}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white">{book.title}</h3>
                    {book.subtitle && (
                      <p className="mt-1 text-sm font-medium text-slate-300">
                        {book.subtitle}
                      </p>
                    )}
                    {book.description && (
                      <p className="mt-2 text-sm leading-relaxed text-slate-400">
                        {book.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="text-lg font-semibold text-white">
                    {formatCurrency(book.price_cents, book.currency)}
                  </span>

                  <a
                    href={stripePaymentLink}
                    className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                  >
                    Adquirir
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Como Funciona */}
        <section id="como-funciona" className="border-t border-white/10 pt-14">
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="rounded-lg border border-white/10 bg-surface p-6">
              <p className="font-mono text-xs uppercase tracking-wider text-gold">
                01 / Escolha
              </p>
              <h3 className="mt-2 text-base font-semibold text-white">
                Selecione o Livro ou Guia
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Veja o tema, a quantidade de páginas e o valor antes de prosseguir.
              </p>
            </div>

            <div className="rounded-lg border border-white/10 bg-surface p-6">
              <p className="font-mono text-xs uppercase tracking-wider text-gold">
                02 / Pagamento
              </p>
              <h3 className="mt-2 text-base font-semibold text-white">
                Checkout Seguro via Stripe
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Pagamento processado com segurança e liberação vinculada ao seu acesso.
              </p>
            </div>

            <div className="rounded-lg border border-white/10 bg-surface p-6">
              <p className="font-mono text-xs uppercase tracking-wider text-gold">
                03 / Leitura
              </p>
              <h3 className="mt-2 text-base font-semibold text-white">
                Acesse na Área do Aluno
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Entre com sua conta para consultar e baixar seus materiais comprados.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE — Plataforma educacional e venda de livros. Conteúdo apenas para fins de estudo.
      </footer>
    </div>
  );
}
