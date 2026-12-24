/** Impede que reloads concorrentes sobrescrevam a UI. */
(function () {
  let generation = 0;

  window.plannerBeginReload = function () {
    return ++generation;
  };

  window.plannerIsReloadCurrent = function (gen) {
    return gen === generation;
  };

  window.plannerInvalidateReloads = function () {
    generation++;
  };
})();
