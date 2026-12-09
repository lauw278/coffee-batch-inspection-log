<?php
declare(strict_types=1);

class BatchController
{
    private const ALLOWED_STATUSES = ['Passed', 'Needs Review', 'Failed'];

    public static function sendJson(array $data, int $statusCode = 200): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
        exit;
    }

    private static function getJsonInput(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    private static function isValidIsoDate(string $dateStr): bool
    {
        $dt = DateTime::createFromFormat('Y-m-d', $dateStr);
        return $dt !== false && $dt->format('Y-m-d') === $dateStr;
    }

    private static function isDuplicateKeyError(PDOException $e): bool
    {
        return $e->getCode() === '23505';
    }

    private static function parseOptionalFloat(array $data, string $field, float $min, float $max, int $precision): ?float
    {
        if (!array_key_exists($field, $data) || $data[$field] === null || $data[$field] === '') {
            return null;
        }

        if (!is_numeric($data[$field])) {
            self::sendJson(['error' => "{$field} must be a valid number"], 400);
        }

        $value = round((float) $data[$field], $precision);
        if ($value < $min || $value > $max) {
            self::sendJson(['error' => "{$field} must be between {$min} and {$max}"], 400);
        }

        return $value;
    }

    private static function parseOptionalInt(array $data, string $field, int $min, int $max): ?int
    {
        if (!array_key_exists($field, $data) || $data[$field] === null || $data[$field] === '') {
            return null;
        }

        if (!is_numeric($data[$field]) || (float) $data[$field] != (int) $data[$field]) {
            self::sendJson(['error' => "{$field} must be a whole number"], 400);
        }

        $value = (int) $data[$field];
        if ($value < $min || $value > $max) {
            self::sendJson(['error' => "{$field} must be between {$min} and {$max}"], 400);
        }

        return $value;
    }

    public static function evaluateScaMetrics(array $metrics): array
    {
        $moisture = $metrics['moisture_content'] ?? null;
        $waterActivity = $metrics['water_activity'] ?? null;
        $primaryDefects = $metrics['primary_defects'] ?? null;
        $secondaryDefects = $metrics['secondary_defects'] ?? null;
        $cuppingScore = $metrics['cupping_score'] ?? null;

        $statuses = [];
        $physicalStatuses = [];

        if ($moisture !== null) {
            if ($moisture >= 10.0 && $moisture <= 12.0) {
                $s = 'Passed';
            } elseif (($moisture >= 9.0 && $moisture < 10.0) || ($moisture > 12.0 && $moisture <= 12.5)) {
                $s = 'Needs Review';
            } else {
                $s = 'Failed';
            }
            $statuses[] = $s;
            $physicalStatuses[] = $s;
        }

        if ($waterActivity !== null) {
            if ($waterActivity >= 0.45 && $waterActivity <= 0.60) {
                $s = 'Passed';
            } elseif ($waterActivity > 0.60 && $waterActivity <= 0.65) {
                $s = 'Needs Review';
            } else {
                $s = 'Failed';
            }
            $statuses[] = $s;
            $physicalStatuses[] = $s;
        }

        if ($primaryDefects !== null) {
            if ($primaryDefects === 0) {
                $s = 'Passed';
            } elseif ($primaryDefects <= 3) {
                $s = 'Needs Review';
            } else {
                $s = 'Failed';
            }
            $statuses[] = $s;
            $physicalStatuses[] = $s;
        }

        if ($secondaryDefects !== null) {
            if ($secondaryDefects <= 5) {
                $s = 'Passed';
            } elseif ($secondaryDefects <= 12) {
                $s = 'Needs Review';
            } else {
                $s = 'Failed';
            }
            $statuses[] = $s;
            $physicalStatuses[] = $s;
        }

        if ($cuppingScore !== null) {
            if ($cuppingScore >= 80.0) {
                $statuses[] = 'Passed';
            } elseif ($cuppingScore >= 75.0) {
                $statuses[] = 'Needs Review';
            } else {
                $statuses[] = 'Failed';
            }
        }

        if (empty($statuses)) {
            return [
                'has_metrics' => false,
                'recommended_status' => null,
                'sca_grade' => '',
            ];
        }

        if (in_array('Failed', $statuses, true)) {
            $recommended = 'Failed';
        } elseif (in_array('Needs Review', $statuses, true)) {
            $recommended = 'Needs Review';
        } else {
            $recommended = 'Passed';
        }

        $physicalAllPassed = !in_array('Failed', $physicalStatuses, true)
            && !in_array('Needs Review', $physicalStatuses, true);

        if ($recommended === 'Failed') {
            $grade = 'Below Standard';
        } elseif ($cuppingScore !== null) {
            if ($cuppingScore >= 90.0 && $physicalAllPassed) {
                $grade = 'Specialty · Outstanding';
            } elseif ($cuppingScore >= 85.0 && $physicalAllPassed) {
                $grade = 'Specialty · Excellent';
            } elseif ($cuppingScore >= 80.0 && $physicalAllPassed) {
                $grade = 'Specialty · Very Good';
            } elseif ($cuppingScore >= 75.0) {
                $grade = 'Premium Grade';
            } else {
                $grade = 'Below Standard';
            }
        } else {
            $grade = $physicalAllPassed ? 'Specialty Green' : 'Premium Green';
        }

        return [
            'has_metrics' => true,
            'recommended_status' => $recommended,
            'sca_grade' => $grade,
        ];
    }

    private static function formatBatchRow(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'batch_code' => $row['batch_code'],
            'coffee_origin' => $row['coffee_origin'],
            'processing_method' => $row['processing_method'],
            'inspection_date' => $row['inspection_date'],
            'quality_status' => $row['quality_status'],
            'moisture_content' => $row['moisture_content'] !== null ? (float) $row['moisture_content'] : null,
            'water_activity' => $row['water_activity'] !== null ? (float) $row['water_activity'] : null,
            'primary_defects' => $row['primary_defects'] !== null ? (int) $row['primary_defects'] : null,
            'secondary_defects' => $row['secondary_defects'] !== null ? (int) $row['secondary_defects'] : null,
            'screen_size' => $row['screen_size'] ?? '',
            'cupping_score' => $row['cupping_score'] !== null ? (float) $row['cupping_score'] : null,
            'sca_grade' => $row['sca_grade'] ?? '',
            'notes' => $row['notes'] ?? '',
        ];
    }

    private static function validatePayload(array $data, bool $isUpdate = false): array
    {
        $requiredFields = [
            'batch_code',
            'coffee_origin',
            'processing_method',
            'inspection_date',
        ];

        foreach ($requiredFields as $field) {
            if (!isset($data[$field]) || !is_string($data[$field]) || trim($data[$field]) === '') {
                self::sendJson(['error' => "{$field} is required"], 400);
            }
        }

        $batchCode = trim($data['batch_code']);
        $coffeeOrigin = trim($data['coffee_origin']);
        $processingMethod = trim($data['processing_method']);
        $inspectionDate = trim($data['inspection_date']);
        $qualityStatus = isset($data['quality_status']) && is_string($data['quality_status'])
            ? trim($data['quality_status'])
            : '';
        $notes = $data['notes'] ?? '';

        $moistureContent = self::parseOptionalFloat($data, 'moisture_content', 0.0, 30.0, 2);
        $waterActivity = self::parseOptionalFloat($data, 'water_activity', 0.0, 1.0, 3);
        $primaryDefects = self::parseOptionalInt($data, 'primary_defects', 0, 500);
        $secondaryDefects = self::parseOptionalInt($data, 'secondary_defects', 0, 500);
        $cuppingScore = self::parseOptionalFloat($data, 'cupping_score', 0.0, 100.0, 2);
        $screenSize = isset($data['screen_size']) ? trim((string) $data['screen_size']) : '';

        if (mb_strlen($screenSize) > 20) {
            self::sendJson(['error' => 'Screen size is too long'], 400);
        }

        $scaEval = self::evaluateScaMetrics([
            'moisture_content' => $moistureContent,
            'water_activity' => $waterActivity,
            'primary_defects' => $primaryDefects,
            'secondary_defects' => $secondaryDefects,
            'cupping_score' => $cuppingScore,
        ]);

        $autoGrade = !empty($data['auto_grade']);
        if (($autoGrade || $qualityStatus === '') && $scaEval['recommended_status'] !== null) {
            $qualityStatus = $scaEval['recommended_status'];
        }

        if ($qualityStatus === '') {
            self::sendJson(['error' => 'quality_status is required'], 400);
        }

        if ($isUpdate) {
            if (mb_strlen($batchCode) > 30 || mb_strlen($coffeeOrigin) > 120) {
                self::sendJson(['error' => 'Input is too long'], 400);
            }
        } else {
            if (mb_strlen($batchCode) > 30) {
                self::sendJson(['error' => 'Batch code is too long'], 400);
            }
            if (mb_strlen($coffeeOrigin) > 120) {
                self::sendJson(['error' => 'Coffee origin is too long'], 400);
            }
        }

        if (mb_strlen($processingMethod) > 80) {
            self::sendJson(['error' => 'Processing method is too long'], 400);
        }

        if (!in_array($qualityStatus, self::ALLOWED_STATUSES, true)) {
            self::sendJson(['error' => 'Invalid quality status'], 400);
        }

        if (!is_string($notes)) {
            self::sendJson(['error' => $isUpdate ? 'Invalid notes' : 'Notes must be text'], 400);
        }

        if (mb_strlen($notes) > 1000) {
            self::sendJson(['error' => $isUpdate ? 'Invalid notes' : 'Notes are too long'], 400);
        }

        if (!self::isValidIsoDate($inspectionDate)) {
            self::sendJson([
                'error' => $isUpdate
                    ? 'Invalid inspection date'
                    : 'Inspection date must use YYYY-MM-DD format',
            ], 400);
        }

        return [
            'batch_code' => $batchCode,
            'coffee_origin' => $coffeeOrigin,
            'processing_method' => $processingMethod,
            'inspection_date' => $inspectionDate,
            'quality_status' => $qualityStatus,
            'moisture_content' => $moistureContent,
            'water_activity' => $waterActivity,
            'primary_defects' => $primaryDefects,
            'secondary_defects' => $secondaryDefects,
            'screen_size' => $screenSize,
            'cupping_score' => $cuppingScore,
            'sca_grade' => $scaEval['sca_grade'],
            'notes' => trim($notes),
        ];
    }

    public static function health(): void
    {
        try {
            $pdo = getDbConnection();
            $pdo->query('SELECT 1');
            self::sendJson([
                'status' => 'healthy',
                'database' => 'connected',
            ], 200);
        } catch (Throwable $e) {
            error_log('Health check failed: ' . $e->getMessage());
            self::sendJson([
                'status' => 'unhealthy',
                'database' => 'disconnected',
            ], 503);
        }
    }

    public static function getAll(): void
    {
        try {
            $pdo = getDbConnection();
            $stmt = $pdo->query("
                SELECT
                    id,
                    batch_code,
                    coffee_origin,
                    processing_method,
                    inspection_date,
                    quality_status,
                    moisture_content,
                    water_activity,
                    primary_defects,
                    secondary_defects,
                    screen_size,
                    cupping_score,
                    sca_grade,
                    notes
                FROM coffee_batches
                ORDER BY id DESC
            ");

            $batches = array_map(fn($row) => self::formatBatchRow($row), $stmt->fetchAll());
            self::sendJson($batches, 200);
        } catch (Throwable $e) {
            error_log('Could not retrieve inspection records: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not retrieve inspection records'], 500);
        }
    }

    public static function getByCode(string $batchCode): void
    {
        $code = trim($batchCode);
        if ($code === '') {
            self::sendJson(['error' => 'Batch code is required'], 400);
        }

        try {
            $pdo = getDbConnection();
            $stmt = $pdo->prepare("
                SELECT
                    id,
                    batch_code,
                    coffee_origin,
                    processing_method,
                    inspection_date,
                    quality_status,
                    moisture_content,
                    water_activity,
                    primary_defects,
                    secondary_defects,
                    screen_size,
                    cupping_score,
                    sca_grade,
                    notes
                FROM coffee_batches
                WHERE UPPER(batch_code) = UPPER(:batch_code)
                LIMIT 1
            ");
            $stmt->execute(['batch_code' => $code]);
            $row = $stmt->fetch();

            if ($row === false) {
                self::sendJson(['error' => 'Batch not found', 'batch_code' => $code], 404);
            }

            self::sendJson(self::formatBatchRow($row), 200);
        } catch (Throwable $e) {
            error_log('Could not retrieve batch by code: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not retrieve batch'], 500);
        }
    }

    public static function getAnalytics(): void
    {
        try {
            $pdo = getDbConnection();
            $row = $pdo->query("
                SELECT
                    COUNT(*) AS total_batches,
                    COALESCE(SUM(CASE WHEN quality_status = 'Passed' THEN 1 ELSE 0 END), 0) AS passed,
                    COALESCE(SUM(CASE WHEN quality_status = 'Needs Review' THEN 1 ELSE 0 END), 0) AS needs_review,
                    COALESCE(SUM(CASE WHEN quality_status = 'Failed' THEN 1 ELSE 0 END), 0) AS failed,
                    ROUND(AVG(cupping_score), 2) AS avg_cupping_score,
                    ROUND(AVG(moisture_content), 2) AS avg_moisture,
                    COALESCE(SUM(CASE WHEN sca_grade LIKE 'Specialty%' THEN 1 ELSE 0 END), 0) AS specialty_count
                FROM coffee_batches
            ")->fetch();

            $total = (int) $row['total_batches'];
            $passed = (int) $row['passed'];
            $needsReview = (int) $row['needs_review'];
            $failed = (int) $row['failed'];
            $passRate = $total > 0 ? round(($passed / $total) * 100, 2) : 0;

            self::sendJson([
                'total_batches' => $total,
                'passed' => $passed,
                'needs_review' => $needsReview,
                'failed' => $failed,
                'pass_rate' => $passRate,
                'avg_cupping_score' => $row['avg_cupping_score'] !== null ? (float) $row['avg_cupping_score'] : null,
                'avg_moisture' => $row['avg_moisture'] !== null ? (float) $row['avg_moisture'] : null,
                'specialty_count' => (int) $row['specialty_count'],
            ], 200);
        } catch (Throwable $e) {
            error_log('Could not retrieve analytics: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not retrieve analytics'], 500);
        }
    }

    public static function getQualityMonitoring(): void
    {
        try {
            $pdo = getDbConnection();

            $distributionRows = $pdo->query("
                SELECT quality_status, COUNT(*) AS count
                FROM coffee_batches
                GROUP BY quality_status
                ORDER BY quality_status
            ")->fetchAll();

            $originRows = $pdo->query("
                SELECT
                    coffee_origin,
                    COALESCE(SUM(CASE WHEN quality_status = 'Passed' THEN 1 ELSE 0 END), 0) AS passed,
                    COALESCE(SUM(CASE WHEN quality_status = 'Needs Review' THEN 1 ELSE 0 END), 0) AS needs_review,
                    COALESCE(SUM(CASE WHEN quality_status = 'Failed' THEN 1 ELSE 0 END), 0) AS failed,
                    ROUND(AVG(cupping_score), 2) AS avg_cupping,
                    COUNT(*) AS total
                FROM coffee_batches
                GROUP BY coffee_origin
                ORDER BY coffee_origin
            ")->fetchAll();

            $methodRows = $pdo->query("
                SELECT
                    processing_method,
                    COALESCE(SUM(CASE WHEN quality_status = 'Passed' THEN 1 ELSE 0 END), 0) AS passed,
                    COALESCE(SUM(CASE WHEN quality_status = 'Needs Review' THEN 1 ELSE 0 END), 0) AS needs_review,
                    COALESCE(SUM(CASE WHEN quality_status = 'Failed' THEN 1 ELSE 0 END), 0) AS failed,
                    COUNT(*) AS total
                FROM coffee_batches
                GROUP BY processing_method
                ORDER BY processing_method
            ")->fetchAll();

            $trendRows = $pdo->query("
                SELECT
                    inspection_date,
                    COALESCE(SUM(CASE WHEN quality_status = 'Passed' THEN 1 ELSE 0 END), 0) AS passed,
                    COALESCE(SUM(CASE WHEN quality_status = 'Needs Review' THEN 1 ELSE 0 END), 0) AS needs_review,
                    COALESCE(SUM(CASE WHEN quality_status = 'Failed' THEN 1 ELSE 0 END), 0) AS failed,
                    COUNT(*) AS total
                FROM coffee_batches
                GROUP BY inspection_date
                ORDER BY inspection_date
            ")->fetchAll();

            $scaRows = $pdo->query("
                SELECT
                    CASE WHEN sca_grade = '' OR sca_grade IS NULL THEN 'Not Graded' ELSE sca_grade END AS grade,
                    COUNT(*) AS count
                FROM coffee_batches
                GROUP BY grade
                ORDER BY count DESC, grade ASC
            ")->fetchAll();

            $techRow = $pdo->query("
                SELECT
                    ROUND(AVG(moisture_content), 2) AS avg_moisture,
                    ROUND(AVG(water_activity), 3) AS avg_water_activity,
                    ROUND(AVG(cupping_score), 2) AS avg_cupping_score,
                    ROUND(AVG(primary_defects), 2) AS avg_primary_defects,
                    ROUND(AVG(secondary_defects), 2) AS avg_secondary_defects
                FROM coffee_batches
            ")->fetch();

            self::sendJson([
                'distribution' => array_map(fn($r) => [
                    'status' => $r['quality_status'],
                    'count' => (int) $r['count'],
                ], $distributionRows),
                'by_origin' => array_map(fn($r) => [
                    'origin' => $r['coffee_origin'],
                    'passed' => (int) $r['passed'],
                    'needs_review' => (int) $r['needs_review'],
                    'failed' => (int) $r['failed'],
                    'avg_cupping' => $r['avg_cupping'] !== null ? (float) $r['avg_cupping'] : null,
                    'total' => (int) $r['total'],
                ], $originRows),
                'by_method' => array_map(fn($r) => [
                    'method' => $r['processing_method'],
                    'passed' => (int) $r['passed'],
                    'needs_review' => (int) $r['needs_review'],
                    'failed' => (int) $r['failed'],
                    'total' => (int) $r['total'],
                ], $methodRows),
                'trends' => array_map(fn($r) => [
                    'date' => $r['inspection_date'],
                    'passed' => (int) $r['passed'],
                    'needs_review' => (int) $r['needs_review'],
                    'failed' => (int) $r['failed'],
                    'total' => (int) $r['total'],
                ], $trendRows),
                'sca_grades' => array_map(fn($r) => [
                    'grade' => $r['grade'],
                    'count' => (int) $r['count'],
                ], $scaRows),
                'technical_summary' => [
                    'avg_moisture' => $techRow['avg_moisture'] !== null ? (float) $techRow['avg_moisture'] : null,
                    'avg_water_activity' => $techRow['avg_water_activity'] !== null ? (float) $techRow['avg_water_activity'] : null,
                    'avg_cupping_score' => $techRow['avg_cupping_score'] !== null ? (float) $techRow['avg_cupping_score'] : null,
                    'avg_primary_defects' => $techRow['avg_primary_defects'] !== null ? (float) $techRow['avg_primary_defects'] : null,
                    'avg_secondary_defects' => $techRow['avg_secondary_defects'] !== null ? (float) $techRow['avg_secondary_defects'] : null,
                ],
            ], 200);
        } catch (Throwable $e) {
            error_log('Could not retrieve quality monitoring data: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not retrieve quality monitoring data'], 500);
        }
    }

    public static function create(): void
    {
        $payload = self::validatePayload(self::getJsonInput(), false);

        try {
            $pdo = getDbConnection();
            $stmt = $pdo->prepare("
                INSERT INTO coffee_batches (
                    batch_code,
                    coffee_origin,
                    processing_method,
                    inspection_date,
                    quality_status,
                    moisture_content,
                    water_activity,
                    primary_defects,
                    secondary_defects,
                    screen_size,
                    cupping_score,
                    sca_grade,
                    notes
                )
                VALUES (
                    :batch_code,
                    :coffee_origin,
                    :processing_method,
                    :inspection_date,
                    :quality_status,
                    :moisture_content,
                    :water_activity,
                    :primary_defects,
                    :secondary_defects,
                    :screen_size,
                    :cupping_score,
                    :sca_grade,
                    :notes
                )
                RETURNING id
            ");
            $stmt->execute($payload);
            $newId = (int) $stmt->fetchColumn();

            self::sendJson([
                'message' => 'Coffee inspection record created',
                'id' => $newId,
                'batch_code' => $payload['batch_code'],
                'quality_status' => $payload['quality_status'],
                'sca_grade' => $payload['sca_grade'],
            ], 201);
        } catch (PDOException $e) {
            if (self::isDuplicateKeyError($e)) {
                self::sendJson(['error' => 'This batch code already exists'], 409);
            }
            error_log('Could not create batch: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not create record'], 500);
        }
    }

    public static function update(int $batchId): void
    {
        $payload = self::validatePayload(self::getJsonInput(), true);
        $payload['id'] = $batchId;

        try {
            $pdo = getDbConnection();

            $checkStmt = $pdo->prepare('SELECT id FROM coffee_batches WHERE id = :id');
            $checkStmt->execute(['id' => $batchId]);
            if ($checkStmt->fetchColumn() === false) {
                self::sendJson(['error' => 'Batch not found'], 404);
            }

            $stmt = $pdo->prepare("
                UPDATE coffee_batches
                SET batch_code = :batch_code,
                    coffee_origin = :coffee_origin,
                    processing_method = :processing_method,
                    inspection_date = :inspection_date,
                    quality_status = :quality_status,
                    moisture_content = :moisture_content,
                    water_activity = :water_activity,
                    primary_defects = :primary_defects,
                    secondary_defects = :secondary_defects,
                    screen_size = :screen_size,
                    cupping_score = :cupping_score,
                    sca_grade = :sca_grade,
                    notes = :notes
                WHERE id = :id
            ");
            $stmt->execute($payload);

            self::sendJson([
                'message' => 'Record updated',
                'quality_status' => $payload['quality_status'],
                'sca_grade' => $payload['sca_grade'],
            ], 200);
        } catch (PDOException $e) {
            if (self::isDuplicateKeyError($e)) {
                self::sendJson(['error' => 'Batch code already exists'], 409);
            }
            error_log('Could not update batch: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not update record'], 500);
        }
    }

    public static function delete(int $batchId): void
    {
        try {
            $pdo = getDbConnection();
            $stmt = $pdo->prepare('DELETE FROM coffee_batches WHERE id = :id');
            $stmt->execute(['id' => $batchId]);

            if ($stmt->rowCount() === 0) {
                self::sendJson(['error' => 'Batch not found'], 404);
            }

            self::sendJson(['message' => 'Record deleted'], 200);
        } catch (Throwable $e) {
            error_log('Could not delete batch: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not delete record'], 500);
        }
    }
}
