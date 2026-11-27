// Farmer Hank's brain: a little state machine with no drawing and no browser
// in it. He patrols the yard, chases the turkey when he sees it, searches the
// last place he saw it when it hides, and corners the gate when the turkey is
// nearly through — so the escape always ends in a narrow sprint.

export const FARMER_PATROL = 'patrol';
export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';
export const FARMER_CORNER = 'corner';

const WAYPOINTS = [
  { x: 200, y: 480 },
  { x: 640, y: 380 },
  { x: 1020, y: 480 },
  { x: 640, y: 560 },
];

export function createFarmer(random) {
  const farmer = {
    x: 180,
    y: 420,
    width: 58,
    height: 84,
    mode: FARMER_PATROL,
    waypoint: 0,
    lastSeen: { x: 640, y: 400 },
    searchTime: 0,
    alert: 0,
    face: 1,
  };

  function reset(stage) {
    farmer.x = 180 + random() * 120;
    farmer.y = 400 + random() * 120;
    farmer.mode = FARMER_PATROL;
    farmer.waypoint = 0;
    farmer.searchTime = 0;
    farmer.alert = 0;
    farmer.face = 1;
    void stage;
  }

  /**
   * One fixed step. `turkey` is the player's box, `hidden` says it is inside a
   * haystack, `gate` is the exit door. Returns true on the step Hank first
   * spots the turkey (so the caller can sound the alarm).
   */
  function update(dt, turkey, hidden, gate, stageCfg) {
    const dx = turkey.x + turkey.width / 2 - (farmer.x + farmer.width / 2);
    const dy = turkey.y + turkey.height / 2 - (farmer.y + farmer.height / 2);
    const dist = Math.hypot(dx, dy);
    const sees = !hidden && dist < stageCfg.sight;
    let spotted = false;

    if (sees && farmer.mode !== FARMER_CHASE) {
      farmer.mode = FARMER_CHASE;
      spotted = true;
    }
    if (farmer.mode === FARMER_CHASE && !sees) {
      farmer.mode = FARMER_SEARCH;
      farmer.lastSeen = { x: turkey.x, y: turkey.y };
      farmer.searchTime = 3;
    }

    let tx;
    let ty;
    let speed = stageCfg.farmerSpeed;
    if (farmer.mode === FARMER_CHASE) {
      tx = turkey.x + turkey.width / 2;
      ty = turkey.y + turkey.height / 2;
      // Nearly through? Hank abandons the chase and guards the gate instead.
      const gateDx = gate.x + gate.width / 2 - (turkey.x + turkey.width / 2);
      const gateDy = gate.y + gate.height / 2 - (turkey.y + turkey.height / 2);
      if (Math.hypot(gateDx, gateDy) < 260) {
        farmer.mode = FARMER_CORNER;
      }
    } else if (farmer.mode === FARMER_CORNER) {
      tx = gate.x + gate.width / 2;
      ty = gate.y + gate.height / 2;
      speed *= 1.15;
      if (dist > stageCfg.sight * 1.2) farmer.mode = FARMER_PATROL;
    } else if (farmer.mode === FARMER_SEARCH) {
      tx = farmer.lastSeen.x + turkey.width / 2;
      ty = farmer.lastSeen.y + turkey.height / 2;
      speed *= 0.7;
      farmer.searchTime -= dt;
      if (farmer.searchTime <= 0) farmer.mode = FARMER_PATROL;
    } else {
      const wp = WAYPOINTS[farmer.waypoint];
      tx = wp.x;
      ty = wp.y;
      speed *= 0.55;
      if (Math.hypot(tx - (farmer.x + farmer.width / 2), ty - (farmer.y + farmer.height / 2)) < 30) {
        farmer.waypoint = (farmer.waypoint + 1) % WAYPOINTS.length;
      }
    }

    const mx = tx - (farmer.x + farmer.width / 2);
    const my = ty - (farmer.y + farmer.height / 2);
    const len = Math.hypot(mx, my);
    if (len > 1) {
      farmer.x += (mx / len) * speed * dt;
      farmer.y += (my / len) * speed * dt;
      farmer.face = mx >= 0 ? 1 : -1;
    }
    farmer.x = Math.max(0, Math.min(1280 - farmer.width, farmer.x));
    farmer.y = Math.max(120, Math.min(620 - farmer.height, farmer.y));

    const target = farmer.mode === FARMER_CHASE || farmer.mode === FARMER_CORNER ? 1 : 0;
    farmer.alert += (target - farmer.alert) * Math.min(1, dt * 4);
    return spotted;
  }

  reset(0);
  return { farmer, reset, update };
}
