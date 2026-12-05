// PUB-15 · About ELECOM · /about · P3. Mandate, contact, commissioners, college representatives. API: searchPeople, listColleges.
import { ListGroup, ListRow, PageHeader, Tile, Avatar, Button } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { GroupTitle } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { listColleges, searchPeople } from '@/mock/api';
import type { Person } from '@/data/types';

function People({ list, subOf }: { list: Person[]; subOf: (p: Person) => string }) {
  return <ListGroup>{list.map((p) => <ListRow key={p.id} icon={<Avatar initials={p.initials} size={36} />} label={p.display_name} sub={subOf(p)} chevron={false} />)}</ListGroup>;
}

export default function About() {
  const people = useApi(() => searchPeople(''), []);
  const cols = useApi(() => listColleges(), []);
  return (
    <div data-screen="PUB-15">
      <PageHeader eyebrow="Central Mindanao University" title="About ELECOM" />
      <p className="mb-6 max-w-[68ch] text-[17px] leading-7 text-ink-2">The Commission on Elections (ELECOM) runs fair student elections at CMU. It keeps the voter list, screens candidates, opens and closes voting, counts and certifies the results, and handles complaints. Everything it does for an election is written in an audit log.</p>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
        <Tile className="lg:col-span-4 lg:order-last">
          <GroupTitle>Contact</GroupTitle>
          <p className="mt-2 text-[16px] font-bold text-ink">ELECOM Office</p>
          <p className="text-[15px] text-ink-2">Student Center, Room 2<br />8 AM – 5 PM</p>
          <Button to="/help" variant="tonal" full className="mt-4">Get help or report a problem</Button>
        </Tile>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-start lg:col-span-8 lg:gap-4">
          <ScreenState q={people} className="md:col-span-2">
            {(ps) => {
              const staff = ps.filter((p) => p.kind === 'staff' && p.title && !/watcher|System Admin|officer/i.test(p.title));
              return (
                <>
                  <Tile>
                    <GroupTitle className="mb-1">University commission</GroupTitle>
                    <People list={staff.filter((p) => !p.college_id)} subOf={(p) => p.title!} />
                  </Tile>
                  <Tile>
                    <GroupTitle>College representatives</GroupTitle>
                    <p className="mb-1 text-[13px] text-ink-3">Every college also has a help desk in its lobby.</p>
                    <People list={staff.filter((p) => p.college_id)} subOf={(p) => {
                      const college = cols.data?.find((c) => c.id === p.college_id)?.name;
                      return !college || p.title!.startsWith(college) ? p.title! : `${college} · ${p.title}`;
                    }} />
                    <Button to="/polling-places" variant="text" className="mt-1">Find your college desk</Button>
                  </Tile>
                </>
              );
            }}
          </ScreenState>
        </div>
      </div>
    </div>
  );
}
