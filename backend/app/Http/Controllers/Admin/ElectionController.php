<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Domain\Voting\Services\BallotBuilder;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\Election;
use App\Models\HandoverItem;
use App\Models\Position;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;

/** Elections, ballot positions and the editable college list. */
class ElectionController extends Controller
{
    public function index()
    {
        return Inertia::render('admin/elections/Index', [
            'elections' => Election::query()->withCount(['positions', 'participations'])->orderByDesc('start_at')->get(),
            'colleges' => College::query()->orderBy('sort_order')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $election = Election::query()->create($data + ['status' => 'draft']);
        foreach (HandoverItem::DEFAULT_ITEMS as $i => $item) {
            $election->handoverItems()->create(['item' => $item, 'sort_order' => $i]);
        }
        Audit::log("Created election {$election->name}", 'info', $election);

        return redirect("/admin/elections/{$election->id}")->with('success', 'Election created. Add positions next.');
    }

    public function edit(Election $election)
    {
        return Inertia::render('admin/elections/Edit', [
            'election' => $election,
            'positions' => $election->positions()->withCount('candidates')->get(),
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name']),
        ]);
    }

    public function preview(Request $request, Election $election, BallotBuilder $builder)
    {
        $validated = $request->validate([
            'college' => ['nullable', 'string', 'exists:colleges,code'],
        ]);
        $colleges = College::query()->orderBy('sort_order')->get(['code', 'name']);
        $requestedCollege = $validated['college'] ?? null;
        $userCollege = $request->user()?->college;

        if ($userCollege !== null) {
            abort_if($requestedCollege !== null && $requestedCollege !== $userCollege, 403);
            abort_if($election->scope === 'college' && $election->college !== $userCollege, 403);
            $selectedCollege = $userCollege;
            $colleges = $colleges->where('code', $userCollege)->values();
        } elseif ($election->scope === 'college') {
            abort_if($requestedCollege !== null && $requestedCollege !== $election->college, 403);
            $selectedCollege = $election->college;
            $colleges = $colleges->where('code', $selectedCollege)->values();
        } else {
            $selectedCollege = $requestedCollege ?? $colleges->first()?->code;
        }

        return Inertia::render('admin/elections/Preview', [
            'election' => $election->only(['id', 'name', 'scope', 'college']),
            'colleges' => $colleges,
            'selectedCollege' => $selectedCollege,
            'positions' => $builder->buildForCollege($election, $selectedCollege),
        ]);
    }

    public function update(Request $request, Election $election)
    {
        $election->assertBallotUnlocked();
        $election->update($this->validated($request));
        Audit::log("Updated election settings for {$election->name}", 'info', $election);
        Cache::increment('public_cache_version');

        return back()->with('success', 'Election updated.');
    }

    public function storePosition(Request $request, Election $election)
    {
        $election->assertBallotUnlocked();
        $p = $election->positions()->create($this->position($request));
        Audit::log("Added position {$p->title}", 'info', $p);

        return back()->with('success', 'Position added.');
    }

    public function updatePosition(Request $request, Position $position)
    {
        $position->election->assertBallotUnlocked();
        $position->update($this->position($request));
        Audit::log("Updated position {$position->title}", 'info', $position);

        return back()->with('success', 'Position updated.');
    }

    public function destroyPosition(Position $position)
    {
        $position->election->assertBallotUnlocked();
        abort_if($position->candidates()->exists(), 409, 'This position already has candidates.');
        Audit::log("Removed position {$position->title}", 'info', $position);
        $position->delete();

        return back()->with('success', 'Position removed.');
    }

    public function storeCollege(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'alpha_dash', 'max:20', 'unique:colleges,code'], 'name' => ['required', 'string', 'max:190'], 'polling_place' => ['nullable', 'string', 'max:190']]);
        $c = College::query()->create($data + ['sort_order' => College::query()->max('sort_order') + 1]);
        Audit::log("Added college {$c->code}", 'info', $c);

        return back()->with('success', 'College added.');
    }

    public function updateCollege(Request $request, College $college)
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:190'], 'polling_place' => ['nullable', 'string', 'max:190']]);
        $college->update($data);
        Audit::log("Updated college {$college->code}", 'info', $college);

        return back()->with('success', 'College updated.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:190'],
            'scope' => ['required', 'in:university,college'],
            'college' => ['nullable', 'required_if:scope,college', 'exists:colleges,code'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'onsite_end_at' => ['nullable', 'date', 'after:start_at'],
            'grace_minutes' => ['sometimes', 'required', 'integer', 'between:0,60'],
            'online_enabled' => ['boolean'],
            'onsite_enabled' => ['boolean'],
            'electronic_ballot_enabled' => ['boolean'],
            'is_mock' => ['boolean'],
        ]);
    }

    private function position(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'seats' => ['required', 'integer', 'between:1,30'],
            'max_votes' => ['nullable', 'integer', 'between:1,30'],
            'college' => ['nullable', 'exists:colleges,code'],
            'sort_order' => ['nullable', 'integer'],
        ]);

        return $data + ['sort_order' => 0];
    }
}
