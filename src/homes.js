// Three invented homes to start from. None of them was used in training.
const HOMES = (() => {
  const R = (name, x, y, w, h) => ({ name, x, y, w, h }), S = (kind, x, y, w, h) => ({ kind, x, y, w, h });
  const make = (name, start, rooms, doors, stuff) => ({ name, start, rooms: rooms.map(r => R(...r)), doors: doors.flatMap(([x, y, d]) => [{ x, y, d }, d ? { x: x + 1, y, d } : { x, y: y + 1, d }]), stuff: stuff.map(s => S(...s)) });
  return [
    make('The flat', [12, 10],
      [['Living room', 1, 1, 11, 8], ['Kitchen', 12, 1, 7, 7], ['Bathroom', 19, 1, 7, 5], ['Hall', 12, 8, 7, 3], ['Bedroom', 1, 9, 11, 9], ['Kids’ room', 12, 11, 8, 7], ['Guest room', 19, 6, 7, 5], ['Study', 20, 11, 6, 7]],
      [[11, 5, 0], [11, 9, 0], [14, 7, 1], [14, 10, 1], [18, 8, 0], [21, 5, 1], [22, 10, 1], [4, 8, 1]],
      [['sofa', 4, 1, 4, 2], ['table', 4, 4, 3, 2], ['plant', 1, 1, 1, 1], ['plant', 11, 1, 1, 1], ['wardrobe', 1, 5, 1, 3], ['table', 14, 3, 3, 2], ['plant', 12, 1, 1, 1], ['bath', 22, 1, 4, 2], ['plant', 19, 1, 1, 1], ['bed', 1, 12, 4, 3], ['wardrobe', 7, 17, 3, 1], ['plant', 1, 17, 1, 1], ['sofa', 10, 13, 2, 4], ['bed', 12, 14, 3, 4], ['wardrobe', 19, 13, 1, 3], ['bed', 23, 6, 3, 4], ['table', 23, 13, 3, 2], ['wardrobe', 21, 17, 3, 1], ['plant', 25, 17, 1, 1]]),
    make('The long house', [2, 8],
      [['Hall', 1, 8, 26, 3], ['Living room', 1, 1, 9, 7], ['Kitchen', 10, 1, 6, 7], ['Bedroom', 16, 1, 11, 7], ['Bathroom', 1, 11, 6, 6], ['Study', 7, 11, 6, 6], ['Guest room', 13, 11, 7, 6], ['Kids’ room', 20, 11, 7, 6]],
      [[4, 7, 1], [12, 7, 1], [18, 7, 1], [24, 7, 1], [3, 10, 1], [9, 10, 1], [16, 10, 1], [22, 10, 1], [9, 4, 0]],
      [['sofa', 1, 3, 2, 4], ['table', 5, 3, 3, 2], ['plant', 1, 1, 1, 1], ['table', 12, 3, 2, 3], ['wardrobe', 15, 2, 1, 3], ['bed', 19, 1, 3, 4], ['wardrobe', 26, 1, 1, 3], ['plant', 16, 1, 1, 1], ['bath', 1, 15, 4, 2], ['plant', 6, 16, 1, 1], ['table', 7, 15, 3, 2], ['wardrobe', 12, 13, 1, 3], ['bed', 13, 14, 4, 3], ['wardrobe', 19, 13, 1, 3], ['bed', 24, 13, 3, 4], ['plant', 20, 16, 1, 1], ['plant', 26, 8, 1, 1], ['wardrobe', 13, 8, 3, 1]]),
    make('Grandma’s cottage', [11, 9],
      [['Living room', 7, 6, 10, 8], ['Kitchen', 17, 5, 7, 6], ['Bedroom', 3, 2, 8, 4], ['Bathroom', 11, 2, 6, 4], ['Sewing room', 2, 6, 5, 7], ['Pantry', 17, 11, 4, 5]],
      [[8, 5, 1], [13, 5, 1], [6, 8, 0], [16, 8, 0], [16, 12, 0], [18, 10, 1]],
      [['sofa', 11, 12, 4, 2], ['table', 12, 8, 3, 2], ['plant', 7, 13, 1, 1], ['wardrobe', 7, 6, 1, 2], ['table', 20, 7, 3, 2], ['plant', 23, 5, 1, 1], ['bed', 3, 2, 4, 3], ['wardrobe', 10, 2, 1, 3], ['bath', 13, 2, 4, 2], ['table', 2, 10, 3, 2], ['plant', 2, 6, 1, 1], ['wardrobe', 20, 13, 1, 3], ['plant', 17, 15, 1, 1]]),
  ];
})();
if (typeof module !== 'undefined') module.exports = HOMES;
