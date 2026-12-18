export function ProsePage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl lg:max-w-6xl flex-1 px-4 py-8">
      <article className="flex max-w-3xl flex-col gap-4 leading-relaxed [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1 [&_a]:text-primary [&_a]:underline-offset-2 hover:[&_a]:underline">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </article>
    </main>
  );
}
