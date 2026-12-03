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
        return $e->getCode() === '23000' && (($e->errorInfo[1] ?? null) === 1062);
    }

    private static function validatePayload(array $data, bool $isUpdate = false): array
    {
        $requiredFields = [
            'batch_code',
            'coffee_origin',
            'processing_method',
            'inspection_date',
            'quality_status',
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
        $qualityStatus = trim($data['quality_status']);
        $notes = $data['notes'] ?? '';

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
                    notes
                FROM coffee_batches
                ORDER BY id DESC
            ");

            $batches = [];
            foreach ($stmt->fetchAll() as $row) {
                $batches[] = [
                    'id' => (int) $row['id'],
                    'batch_code' => $row['batch_code'],
                    'coffee_origin' => $row['coffee_origin'],
                    'processing_method' => $row['processing_method'],
                    'inspection_date' => $row['inspection_date'],
                    'quality_status' => $row['quality_status'],
                    'notes' => $row['notes'] ?? '',
                ];
            }

            self::sendJson($batches, 200);
        } catch (Throwable $e) {
            error_log('Could not retrieve inspection records: ' . $e->getMessage());
            self::sendJson(['error' => 'Could not retrieve inspection records'], 500);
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
                    COALESCE(SUM(CASE WHEN quality_status = 'Failed' THEN 1 ELSE 0 END), 0) AS failed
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
                    notes
                )
                VALUES (:batch_code, :coffee_origin, :processing_method, :inspection_date, :quality_status, :notes)
            ");
            $stmt->execute($payload);
            $newId = (int) $pdo->lastInsertId();

            self::sendJson([
                'message' => 'Coffee inspection record created',
                'id' => $newId,
                'batch_code' => $payload['batch_code'],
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
                    notes = :notes
                WHERE id = :id
            ");
            $stmt->execute($payload);

            self::sendJson(['message' => 'Record updated'], 200);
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
