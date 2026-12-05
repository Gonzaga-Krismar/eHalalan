// PUB-17 · Rules and documents · /documents · P3. Downloads are simulated with a toast.
import { Download } from 'lucide-react';
import { ListGroup, ListRow, PageHeader, Tile } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { GroupTitle } from '@/components/patterns/public';

const GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  { title: 'Rules', items: [['Election Code', 'PDF · 1.2 MB'], ['Candidacy and campaign rules', 'PDF · 480 KB']] },
  { title: 'Resolutions', items: [['Resolution 2027-03: Election calendar', 'PDF · 210 KB'], ['Commission meeting notice: Apr 15', 'PDF · 90 KB']] },
  { title: 'Forms', items: [['Certificate of Candidacy (COC)', 'PDF · 150 KB'], ['Complaint form', 'PDF · 120 KB'], ['Curriculum vitae template', 'PDF · 80 KB']] },
];

export default function Documents() {
  const toast = useToast();
  return (
    <div data-screen="PUB-17">
      <PageHeader eyebrow="ELECOM" title="Rules and documents" sub="Sample documents for the demo." />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:items-start lg:gap-4">
        {GROUPS.map((g) => (
          <Tile key={g.title}>
            <GroupTitle className="mb-1">{g.title}</GroupTitle>
            <ListGroup>
              {g.items.map(([n, s]) => (
                <ListRow key={n} label={n} sub={s} chevron={false} onClick={() => toast({ title: 'Downloaded', body: n, tone: 'success' })}
                  value={<span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-green"><Download className="size-4" aria-hidden />Download</span>} />
              ))}
            </ListGroup>
          </Tile>
        ))}
      </div>
    </div>
  );
}
