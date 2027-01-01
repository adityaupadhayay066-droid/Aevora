'use strict';

const SCENARIOS = {
  SUCCESS: 'SUCCESS',
  DELAYED_SUCCESS: 'DELAYED_SUCCESS',
  FAILURE: 'FAILURE',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  NETWORK_INTERRUPTION: 'NETWORK_INTERRUPTION',
};

/**
 * Deterministic mock gateway outcome simulator.
 * Never uses random outcomes; every scenario maps cleanly to a reproducible result.
 */
async function executeScenario(scenarioInput) {
  const scenario = String(scenarioInput || 'SUCCESS').trim().toUpperCase();

  if (scenario === SCENARIOS.DELAYED_SUCCESS) {
    await new Promise((r) => setTimeout(r, 900));
    return {
      outcome: 'SUCCESS',
      txStatus: 'Success',
      reason: 'Simulated delayed gateway authorization succeeded.',
    };
  }

  if (scenario === SCENARIOS.FAILURE) {
    return {
      outcome: 'FAILURE',
      txStatus: 'Failed',
      reason: 'Simulated bank authorization declined (TEST_DECLINE).',
    };
  }

  if (scenario === SCENARIOS.CANCELLED) {
    return {
      outcome: 'CANCELLED',
      txStatus: 'Cancelled',
      reason: 'Simulated payment cancelled by customer.',
    };
  }

  if (scenario === SCENARIOS.EXPIRED) {
    return {
      outcome: 'EXPIRED',
      txStatus: 'Expired',
      reason: 'Simulated payment session expired before confirmation.',
    };
  }

  if (scenario === SCENARIOS.NETWORK_INTERRUPTION) {
    const err = new Error('Simulated network timeout between mock gateway and issuer.');
    err.statusCode = 504;
    err.isSimulatedTimeout = true;
    throw err;
  }

  if (scenario === SCENARIOS.SUCCESS) {
    return {
      outcome: 'SUCCESS',
      txStatus: 'Success',
      reason: 'Simulated payment authorized & captured in TEST MODE.',
    };
  }

  const err = new Error(`Unknown simulation scenario: ${scenarioInput}`);
  err.statusCode = 400;
  throw err;
}

module.exports = {
  SCENARIOS,
  executeScenario,
};
