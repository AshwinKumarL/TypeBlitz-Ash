// Which of the seven startup scenes to show. Own storage key: never shared with race rotation.
// Classic script (also importable from Node for tests).
(function (root) {
  var IDS = ['alpine', 'forest', 'nightcity', 'meridian', 'whiteout', 'castle', 'ember'];
  var KEY = 'ttd_startup_shuffle_v1';

  function shuffled(random) {
    var a = IDS.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function valid(s) {
    return !!s && Array.isArray(s.queue) && s.queue.length <= IDS.length
      && s.queue.every(function (id, i) { return IDS.indexOf(id) >= 0 && s.queue.indexOf(id) === i; })
      && (s.last === null || IDS.indexOf(s.last) >= 0);
  }

  function select(storage, random) {
    random = random || Math.random;
    try {
      var s = null;
      try { s = JSON.parse(storage.getItem(KEY)); } catch (e) { /* corrupt or blocked: start over */ }
      if (!valid(s)) s = { last: null, queue: [] };
      var queue = s.queue.slice();
      if (!queue.length) {
        queue = shuffled(random);
        // A new cycle must not repeat the scene that ended the previous one.
        if (queue[0] === s.last) { queue[0] = queue[1]; queue[1] = s.last; }
      }
      var id = queue.shift();
      storage.setItem(KEY, JSON.stringify({ last: id, queue: queue }));
      return id;
    } catch (e) {
      return IDS[Math.floor(random() * IDS.length)];
    }
  }

  root.TBStartupShuffle = { IDS: IDS, KEY: KEY, select: select };
})(typeof window !== 'undefined' ? window : globalThis);
