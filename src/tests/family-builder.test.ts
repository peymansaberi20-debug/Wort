import { parseWikitext } from '../utils/familyBuilder';

const wt = `== lernen ({{Sprache|Deutsch}}) ==
=== {{Wortart|Verb|Deutsch}} ===
{{Deutsch Verb Übersicht}}
{{Abgeleitete Begriffe}}
:[[Lerner]], [[lernbar]], [[Lernen]], [[Auslernen|auslernen]]

{{Übersetzungen}}
== lernen ({{Sprache|Englisch}}) ==
{{Wortart|Verb|Englisch}}
`;
const p = parseWikitext('lernen', wt);
if (!p || !p.kinds.includes('verb')) throw new Error('verb not detected');
if (p.kinds.length !== 1) throw new Error('English section leaked');
for (const x of ['Lerner', 'lernbar', 'Lernen']) if (!p.related.includes(x)) throw new Error('missing related ' + x);

const noun = parseWikitext('Sache', `== Sache ({{Sprache|Deutsch}}) ==\n=== {{Wortart|Substantiv|Deutsch}}, {{f}} ===\n{{Deutsch Substantiv Übersicht\n|Genus=f\n|Nominativ Plural=Sachen\n}}`);
if (noun?.genus !== 'f' || noun.plural !== 'Sachen') throw new Error('noun parse');
if (parseWikitext('x', '== x ({{Sprache|Englisch}}) ==') !== null) throw new Error('non-German must be null');
console.log('family-builder ✓');
