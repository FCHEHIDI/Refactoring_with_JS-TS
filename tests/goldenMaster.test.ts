import { readFileSync } from 'fs';
import { join } from 'path';
import { run as runLegacy } from '../legacy/orderReportLegacy';
import { run as runRefactored } from '../src/index';

describe('Golden Master Test', () => {
  it('should produce identical output to legacy code (legacy validation)', () => {
    // Arrange: Load expected output from legacy
    const expectedPath = join(__dirname, '..', 'legacy', 'expected', 'report.txt');
    const expectedOutput = readFileSync(expectedPath, 'utf-8')
      .replace(/\r\n/g, '\n')  // Normalize line endings
      .trim();

    // Act: Execute legacy code
    const actualOutput = runLegacy()
      .replace(/\r\n/g, '\n')  // Normalize line endings
      .trim();

    // Assert: Compare character by character
    expect(actualOutput).toBe(expectedOutput);
  });

  it('should produce identical output to legacy code (refactored)', async () => {
    // Arrange: Load expected output from legacy
    const expectedPath = join(__dirname, '..', 'legacy', 'expected', 'report.txt');
    const expectedOutput = readFileSync(expectedPath, 'utf-8')
      .replace(/\r\n/g, '\n')  // Normalize line endings
      .trim();

    // Act: Execute refactored code (ASYNC)
    const actualOutput = (await runRefactored())
      .replace(/\r\n/g, '\n')  // Normalize line endings
      .trim();

    // Assert: Compare character by character
    expect(actualOutput).toBe(expectedOutput);
  }, 10000); // Increased timeout for async operations

  it('should preserve output.json generation (legacy)', () => {
    // Arrange & Act
    runLegacy();

    // Assert: Verify JSON file exists and is valid
    const jsonPath = join(__dirname, '..', 'legacy', 'output.json');
    const jsonContent = readFileSync(jsonPath, 'utf-8');
    const jsonData = JSON.parse(jsonContent);

    // Verify structure
    expect(Array.isArray(jsonData)).toBe(true);
    expect(jsonData.length).toBeGreaterThan(0);
    expect(jsonData[0]).toHaveProperty('customer_id');
    expect(jsonData[0]).toHaveProperty('name');
    expect(jsonData[0]).toHaveProperty('total');
    expect(jsonData[0]).toHaveProperty('currency');
    expect(jsonData[0]).toHaveProperty('loyalty_points');
  });

  it('should preserve output.json generation (refactored)', async () => {
    // Arrange & Act
    await runRefactored();

    // Assert: Verify JSON file exists and is valid
    const jsonPath = join(__dirname, '..', 'legacy', 'output.json');
    const jsonContent = readFileSync(jsonPath, 'utf-8');
    const jsonData = JSON.parse(jsonContent);

    // Verify structure
    expect(Array.isArray(jsonData)).toBe(true);
    expect(jsonData.length).toBeGreaterThan(0);
    expect(jsonData[0]).toHaveProperty('customer_id');
    expect(jsonData[0]).toHaveProperty('name');
    expect(jsonData[0]).toHaveProperty('total');
    expect(jsonData[0]).toHaveProperty('currency');
    expect(jsonData[0]).toHaveProperty('loyalty_points');
  }, 10000);
});
