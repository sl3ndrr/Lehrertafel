import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const fields = ['titel', 'emoji', 'beschreibung', 'url'];

export function validateLinks(links) {
  if (!Array.isArray(links)) throw new Error('data/links.json: Die Datei muss eine Liste in eckigen Klammern enthalten.');
  for (const [index, link] of links.entries()) {
    const entry = 'data/links.json, Eintrag ' + (index + 1) +
      (typeof link?.titel === 'string' && link.titel.trim() ? ' („' + link.titel + '“)' : '');
    if (!link || typeof link !== 'object' || Array.isArray(link)) {
      throw new Error(entry + ': Ein Objekt mit vier Feldern wird erwartet.');
    }
    for (const field of fields) {
      if (typeof link[field] !== 'string' || !link[field].trim()) {
        throw new Error(entry + ', Feld „' + field + '“: Bitte einen ausgefüllten Text angeben.');
      }
    }
    for (const field of Object.keys(link)) {
      if (!fields.includes(field)) throw new Error(entry + ', Feld „' + field + '“: Dieses Feld ist nicht vorgesehen.');
    }
    if (/[\r\n]/.test(link.beschreibung)) {
      throw new Error(entry + ', Feld „beschreibung“: Bitte die Beschreibung in eine Zeile schreiben.');
    }
    if (!/^https?:\/\/[^/\s?#\\]+/i.test(link.url) || /[\s\\]/.test(link.url) || !URL.canParse(link.url)) {
      throw new Error(entry + ', Feld „url“: Bitte eine vollständige Adresse mit https:// oder http:// angeben.');
    }
  }
  return links;
}

export function readLinks() {
  let links;
  try {
    links = JSON.parse(readFileSync(new URL('../data/links.json', import.meta.url), 'utf8'));
  } catch (error) {
    throw new Error('data/links.json: Die Datei konnte nicht als JSON gelesen werden. ' + error.message);
  }
  return validateLinks(links);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    console.log('Linksammlung: ' + readLinks().length + ' gültige Einträge.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
