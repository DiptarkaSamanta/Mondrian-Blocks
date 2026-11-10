import json, random, time

pieces = [
    ('blue_3x3', [(3, 3)], '#1E51D4', 'Cobalt Blue 3x3'),
    ('red_3x4', [(3, 4), (4, 3)], '#E52521', 'Mondrian Red 3x4'),
    ('yellow_2x5', [(2, 5), (5, 2)], '#F5C400', 'Cadmium Yellow 2x5'),
    ('yellow_2x4', [(2, 4), (4, 2)], '#FFD600', 'Lemon Yellow 2x4'),
    ('white_1x5', [(1, 5), (5, 1)], '#F0F2F5', 'Porcelain White 1x5'),
    ('yellow_2x3', [(2, 3), (3, 2)], '#EAA800', 'Ochre Yellow 2x3'),
    ('white_1x4', [(1, 4), (4, 1)], '#FFFFFF', 'Pure White 1x4'),
    ('blue_2x2', [(2, 2)], '#0D47A1', 'Ultramarine 2x2'),
]

FULL_BOARD = (1 << 64) - 1
COLORED_PIECES_MASK = (1 << 8) - 1

placements_by_cell = {c: [] for c in range(64)}
for p_idx, (name, orientations, color, title) in enumerate(pieces):
    for h, w in orientations:
        for r in range(8 - h + 1):
            for c in range(8 - w + 1):
                mask = 0
                for dr in range(h):
                    for dc in range(w):
                        mask |= 1 << ((r + dr) * 8 + (c + dc))
                top_left = r * 8 + c
                placements_by_cell[top_left].append((p_idx, mask, r, c, h, w, name, color, title))

black_pieces = [
    ('black_1x3', [(1, 3), (3, 1)], '#18181B', 'Starter Black 1x3'),
    ('black_1x2', [(1, 2), (2, 1)], '#18181B', 'Starter Black 1x2'),
    ('black_1x1', [(1, 1)], '#18181B', 'Starter Black 1x1'),
]

black_masks = []
for name, orientations, color, title in black_pieces:
    ms = []
    for h, w in orientations:
        for r in range(8 - h + 1):
            for c in range(8 - w + 1):
                m = 0
                for dr in range(h):
                    for dc in range(w):
                        m |= 1 << ((r + dr) * 8 + (c + dc))
                ms.append({
                    'id': name,
                    'mask': m,
                    'r': r,
                    'c': c,
                    'w': w,
                    'h': h,
                    'color': color,
                    'title': title
                })
    black_masks.append(ms)

def solve_colored(board, limit=8):
    sols = []
    def search(b, used_mask, cur_sol):
        if used_mask == COLORED_PIECES_MASK:
            sols.append(list(cur_sol))
            return
        empty_cell = (b ^ FULL_BOARD)
        cell = (empty_cell & -empty_cell).bit_length() - 1
        for p_idx, mask, r, c, h, w, name, color, title in placements_by_cell[cell]:
            if not (used_mask & (1 << p_idx)) and not (b & mask):
                cur_sol.append({
                    'id': name,
                    'r': r,
                    'c': c,
                    'w': w,
                    'h': h,
                    'color': color,
                    'title': title
                })
                search(b | mask, used_mask | (1 << p_idx), cur_sol)
                cur_sol.pop()
                if len(sols) >= limit:
                    return
    search(board, 0, [])
    return sols

random.seed(12345)
targets = {
    'Beginner': 22,
    'Advanced': 22,
    'Master': 22,
    'Grandmaster': 22,
    'Expert': 20,
    'Masterpiece': 20
}

categories = {k: [] for k in targets}
seen_starters = set()

print('Generating levels across all tiers...')
start_time = time.time()
attempts = 0

while any(len(categories[k]) < targets[k] for k in targets):
    attempts += 1
    b1 = random.choice(black_masks[0])
    b2 = random.choice(black_masks[1])
    b3 = random.choice(black_masks[2])

    if (b1['mask'] & b2['mask']) != 0 or (b1['mask'] & b3['mask']) != 0 or (b2['mask'] & b3['mask']) != 0:
        continue

    starter_board = b1['mask'] | b2['mask'] | b3['mask']
    if starter_board in seen_starters:
        continue
    seen_starters.add(starter_board)

    # Check if this board is solvable
    sols = solve_colored(starter_board, limit=8)
    s_count = len(sols)
    if s_count == 0:
        continue

    starters_info = [
        {'id': b1['id'], 'r': b1['r'], 'c': b1['c'], 'w': b1['w'], 'h': b1['h'], 'color': b1['color'], 'title': b1['title']},
        {'id': b2['id'], 'r': b2['r'], 'c': b2['c'], 'w': b2['w'], 'h': b2['h'], 'color': b2['color'], 'title': b2['title']},
        {'id': b3['id'], 'r': b3['r'], 'c': b3['c'], 'w': b3['w'], 'h': b3['h'], 'color': b3['color'], 'title': b3['title']},
    ]

    item = {
        'starters': starters_info,
        'solution': sols[0],
        'solutionsCount': s_count
    }

    if s_count >= 4 and len(categories['Beginner']) < targets['Beginner']:
        categories['Beginner'].append(item)
    elif s_count == 3 and len(categories['Advanced']) < targets['Advanced']:
        categories['Advanced'].append(item)
    elif s_count == 2 and len(categories['Master']) < targets['Master']:
        categories['Master'].append(item)
    elif s_count == 1:
        if len(categories['Grandmaster']) < targets['Grandmaster']:
            categories['Grandmaster'].append(item)
        elif len(categories['Expert']) < targets['Expert']:
            categories['Expert'].append(item)
        elif len(categories['Masterpiece']) < targets['Masterpiece']:
            categories['Masterpiece'].append(item)

    if attempts % 500 == 0:
        status = {k: f"{len(categories[k])}/{targets[k]}" for k in targets}
        print(f"Attempts: {attempts} | {status} ({time.time()-start_time:.1f}s)")

print(f"Done in {time.time()-start_time:.2f}s! Total attempts: {attempts}")

all_levels = []
global_id = 1

def build_tier(tier_name, edition_name, items):
    global global_id
    for idx, it in enumerate(items, 1):
        level_entry = {
            'id': global_id,
            'card': idx,
            'edition': edition_name,
            'difficulty': tier_name,
            'title': f'{tier_name} Card #{idx}',
            'starters': it['starters'],
            'solution': it['solution'],
            'solutionsCount': it['solutionsCount']
        }
        all_levels.append(level_entry)
        global_id += 1

build_tier('Beginner', 'Classic 88', categories['Beginner'])
build_tier('Advanced', 'Classic 88', categories['Advanced'])
build_tier('Master', 'Classic 88', categories['Master'])
build_tier('Grandmaster', 'Classic 88', categories['Grandmaster'])
build_tier('Expert', 'Mondrian Expansion', categories['Expert'])
build_tier('Masterpiece', "Piet's Gallery", categories['Masterpiece'])

print(f'Total compiled levels: {len(all_levels)}')

with open('levels.json', 'w', encoding='utf-8') as f:
    json.dump(all_levels, f, indent=2)

with open('levels.js', 'w', encoding='utf-8') as f:
    f.write('window.MONDRIAN_LEVELS = ' + json.dumps(all_levels, indent=2) + ';\n')

print('Wrote levels.json and levels.js successfully!')
