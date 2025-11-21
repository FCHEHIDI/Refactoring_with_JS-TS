import { join } from 'path';
import { OrderReportService } from './services/OrderReportService';

/**
 * Main entry point for the refactored order report system.
 * Async version that preserves legacy behavior (console.log + JSON export).
 */
export async function run(): Promise<string> {
  const dataDir = join(__dirname, '..', 'legacy', 'data');
  const service = new OrderReportService(dataDir);

  const report = await service.generateReport();

  // Side effect: print to console (legacy behavior)
  console.log(report);

  return report;
}

/**
 * Execute if run directly (not imported).
 */
if (require.main === module) {
  run().catch((error) => {
    console.error('Error generating report:', error);
    process.exit(1);
  });
}
