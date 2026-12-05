import { describe, expect, it } from 'vitest';
import { fetchLinkedFile, LinkOpenError, linkOpenRequest } from './linkOpen.js';

const at = (href: string) => {
  const url = new URL(href);
  return { href: url.href, search: url.search };
};

describe('Öffnen per Link', () => {
  it('liest die Adresse aus ?oeffnen=', () => {
    const link = linkOpenRequest(
      at(
        'https://bingenberger.github.io/abgen/?oeffnen=https%3A%2F%2Fschule.example%2FHeft%2001.ablatt',
      ),
    );
    expect(link?.href).toBe('https://schule.example/Heft%2001.ablatt');
  });

  it('löst relative Adressen auf und nimmt nur http(s)', () => {
    expect(linkOpenRequest(at('https://a.example/abgen/?oeffnen=hefte/x.ablatt'))?.href).toBe(
      'https://a.example/abgen/hefte/x.ablatt',
    );
    expect(linkOpenRequest(at('https://a.example/?oeffnen=javascript:alert(1)'))).toBeNull();
    expect(linkOpenRequest(at('file:///home/l/abgen.html?oeffnen=file:///etc/passwd'))).toBeNull();
    expect(linkOpenRequest(at('https://a.example/'))).toBeNull();
  });

  it('lädt die Datei und nennt sie nach dem letzten Pfadteil', async () => {
    const file = await fetchLinkedFile(
      new URL('https://schule.example/hefte/Heft%2001.ablatt'),
      async () => new Response(new Uint8Array([1, 2, 3])),
    );
    expect(file.name).toBe('Heft 01.ablatt');
    expect(file.size).toBe(3);
  });

  it('meldet nicht erreichbare Adressen und Serverfehler verständlich', async () => {
    const url = new URL('https://schule.example/x.ablatt');
    await expect(
      fetchLinkedFile(url, async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).rejects.toThrow(/erlaubt den Abruf von anderen Seiten nicht/);
    await expect(
      fetchLinkedFile(url, async () => new Response('', { status: 404 })),
    ).rejects.toBeInstanceOf(LinkOpenError);
  });
});
