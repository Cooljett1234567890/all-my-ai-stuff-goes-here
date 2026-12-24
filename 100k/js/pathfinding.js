/* 100K — Zero-Allocation Grid A* Pathfinding & Turret Danger Map */
(function () {
  var G = (window.G = window.G || {});

  var W = G.GRID_W;
  var H = G.GRID_H;
  var N = W * H;

  // Pre-allocated typed arrays (ZERO per-frame typed-array allocations)
  var gScore = new Float32Array(N);
  var fScore = new Float32Array(N);
  var cameFrom = new Int32Array(N);
  var visitedStamp = new Uint32Array(N);
  var closedStamp = new Uint32Array(N);
  var heapPos = new Int32Array(N);
  var heapNodes = new Int32Array(N);
  var turretDanger = new Uint8Array(N);

  // Direction offsets (4-way cardinal movement)
  var DX = new Int8Array([1, -1, 0, 0]);
  var DY = new Int8Array([0, 0, 1, -1]);

  var searchId = 1;
  var heapSize = 0;

  G.turretDanger = turretDanger;

  function heapSwap(i, j) {
    var ni = heapNodes[i];
    var nj = heapNodes[j];
    heapNodes[i] = nj;
    heapNodes[j] = ni;
    heapPos[nj] = i;
    heapPos[ni] = j;
  }

  function heapBubbleUp(idx) {
    while (idx > 0) {
      var parent = (idx - 1) >> 1;
      if (fScore[heapNodes[idx]] < fScore[heapNodes[parent]]) {
        heapSwap(idx, parent);
        idx = parent;
      } else {
        break;
      }
    }
  }

  function heapSinkDown(idx) {
    while (true) {
      var left = (idx << 1) + 1;
      var right = left + 1;
      var smallest = idx;
      if (left < heapSize && fScore[heapNodes[left]] < fScore[heapNodes[smallest]]) {
        smallest = left;
      }
      if (right < heapSize && fScore[heapNodes[right]] < fScore[heapNodes[smallest]]) {
        smallest = right;
      }
      if (smallest !== idx) {
        heapSwap(idx, smallest);
        idx = smallest;
      } else {
        break;
      }
    }
  }

  function heapPush(node) {
    var pos = heapSize++;
    heapNodes[pos] = node;
    heapPos[node] = pos;
    heapBubbleUp(pos);
  }

  function heapPop() {
    var top = heapNodes[0];
    heapPos[top] = -1;
    heapSize--;
    if (heapSize > 0) {
      var last = heapNodes[heapSize];
      heapNodes[0] = last;
      heapPos[last] = 0;
      heapSinkDown(0);
    }
    return top;
  }

  G.rebuildTurretDanger = function (state) {
    turretDanger.fill(0);
    if (!state || !state.serverOnline) return turretDanger;

    var range = G.BLOCKS.turret.range;
    var rangeSq = range * range;
    var rCeil = Math.ceil(range);
    var grid = state.grid;

    for (var i = 0; i < N; i++) {
      var b = grid[i];
      if (!b || b.type !== "turret" || !b.powered) continue;

      var bx = b.x;
      var by = b.y;
      var minX = bx - rCeil;
      if (minX < 0) minX = 0;
      var maxX = bx + rCeil;
      if (maxX >= W) maxX = W - 1;
      var minY = by - rCeil;
      if (minY < 0) minY = 0;
      var maxY = by + rCeil;
      if (maxY >= H) maxY = H - 1;

      for (var y = minY; y <= maxY; y++) {
        var dy = y - by;
        var dySq = dy * dy;
        var rowOff = y * W;
        for (var x = minX; x <= maxX; x++) {
          var dx = x - bx;
          if (dx * dx + dySq <= rangeSq) {
            var idx = rowOff + x;
            if (turretDanger[idx] < 255) {
              turretDanger[idx]++;
            }
          }
        }
      }
    }
    return turretDanger;
  };

  G.findPath = function (state, sx, sy, tx, ty, opts) {
    if (sx < 0 || sx >= W || sy < 0 || sy >= H) return null;
    if (tx < 0 || tx >= W || ty < 0 || ty >= H) return null;

    var startIdx = sy * W + sx;
    var goalIdx = ty * W + tx;
    var grid = state.grid;

    // Indestructible goal (e.g. vault) is unreachable
    var goalBlk = grid[goalIdx];
    if (goalBlk && G.BLOCKS[goalBlk.type].indestructible) return null;

    if (startIdx === goalIdx) return [goalIdx];

    opts = opts || {};
    var avoidTurrets = !!opts.avoidTurrets;
    var isEscape = !!opts.isEscape;
    var wallExtra = opts.isTunneler ? 2 : 6;

    // Advance search stamp; reset arrays only on uint32 wraparound
    searchId++;
    if (searchId >= 0xffffffff) {
      visitedStamp.fill(0);
      closedStamp.fill(0);
      searchId = 1;
    }

    heapSize = 0;
    visitedStamp[startIdx] = searchId;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.abs(tx - sx) + Math.abs(ty - sy);
    cameFrom[startIdx] = -1;
    heapPush(startIdx);

    while (heapSize > 0) {
      var cur = heapPop();
      if (cur === goalIdx) {
        // Reconstruct path from start to goal
        var rev = [];
        var p = goalIdx;
        while (p !== -1) {
          rev.push(p);
          p = cameFrom[p];
        }
        rev.reverse();
        return rev;
      }

      closedStamp[cur] = searchId;
      var cx = cur % W;
      var cy = (cur - cx) / W;
      var curG = gScore[cur];

      for (var d = 0; d < 4; d++) {
        var nx = cx + DX[d];
        var ny = cy + DY[d];
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;

        var nIdx = ny * W + nx;
        if (closedStamp[nIdx] === searchId) continue;

        var stepCost = 1;
        var blk = grid[nIdx];
        if (blk) {
          var bType = blk.type;
          if (G.BLOCKS[bType].indestructible) {
            // Vaults are strictly impassable
            continue;
          } else if (bType === "trap") {
            // Traps are walkable at normal cost
            stepCost = 1;
          } else if (bType === "wall") {
            stepCost += wallExtra;
          } else if (bType === "barrel") {
            if (isEscape || nIdx !== goalIdx) {
              stepCost += 4;
            }
          } else {
            // turret, farm, or any other destructible block
            stepCost += 4;
          }
        }

        if (avoidTurrets && turretDanger[nIdx] > 0) {
          stepCost += 18;
        }

        var tentativeG = curG + stepCost;
        if (visitedStamp[nIdx] !== searchId) {
          visitedStamp[nIdx] = searchId;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.abs(tx - nx) + Math.abs(ty - ny);
          cameFrom[nIdx] = cur;
          heapPush(nIdx);
        } else if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.abs(tx - nx) + Math.abs(ty - ny);
          cameFrom[nIdx] = cur;
          var pos = heapPos[nIdx];
          if (pos >= 0) {
            heapBubbleUp(pos);
          } else {
            heapPush(nIdx);
          }
        }
      }
    }

    return null;
  };
})();
