<?php
$level = isset($_REQUEST['level']) ? intval($_REQUEST['level']) : 0;
$mode = isset($_REQUEST['mode']) ? trim($_REQUEST['mode']) : '';

if ($level <= 0 || $mode === '') {
    http_response_code(400);
    exit;
}

$trimMode = str_replace(' ', '', $mode);
$trimModeLower = strtolower($trimMode);
$modeColumnMap = array(
    'sentencemode' => 'Practice',
    'learning' => 'Practice'
);
if (isset($modeColumnMap[$trimModeLower])) {
    $trimMode = $modeColumnMap[$trimModeLower];
}
$allowedModes = array('Regular', 'Endurance', 'BeatTheClock', 'RaceToFinish', 'Practice', 'Freestyle');

if (!in_array($trimMode, $allowedModes, true)) {
    http_response_code(400);
    exit;
}

$scoreColumn = $trimMode . 'Score';
$perfectColumn = $trimMode . 'Perfect';

$db = new SQLite3('enemyvalues.sq3');

$sql = "UPDATE UserChineseLevels SET " . $scoreColumn . " = " . $scoreColumn . " + 1 WHERE Level = :level AND UserID = 'bubness'";
$stmt = $db->prepare($sql);
$stmt->bindValue(':level', $level, SQLITE3_INTEGER);
$result = $stmt->execute();

if (!$result) {
    http_response_code(500);
    exit;
}

if (isset($_REQUEST["diff"])) {
    $diff = intval($_REQUEST["diff"]);
    if ($diff < 0) {
        http_response_code(400);
        exit;
    }
    
    $sql_2 = "SELECT " . $perfectColumn . " FROM UserChineseLevels WHERE Level = :level AND UserID = 'bubness'";

    $stmtCurrentPerfect = $db->prepare($sql_2);
    $stmtCurrentPerfect->bindValue(':level', $level, SQLITE3_INTEGER);
    $resultCurrentPerfect = $stmtCurrentPerfect->execute();

    if (!$resultCurrentPerfect) {
        http_response_code(500);
        exit;
    }

    $currentPerfectScore = $resultCurrentPerfect->fetchArray();

    if ($diff > $currentPerfectScore[0]) {
        $sql_3 = "UPDATE UserChineseLevels SET " . $perfectColumn . " = :diff WHERE Level = :level AND UserID = 'bubness'";
        $stmtUpdatePerfect = $db->prepare($sql_3);
        $stmtUpdatePerfect->bindValue(':diff', $diff, SQLITE3_INTEGER);
        $stmtUpdatePerfect->bindValue(':level', $level, SQLITE3_INTEGER);
        $resultUpdatePerfect = $stmtUpdatePerfect->execute();
        if (!$resultUpdatePerfect) {
            http_response_code(500);
            exit;
        }
    }
}

unset($db);
