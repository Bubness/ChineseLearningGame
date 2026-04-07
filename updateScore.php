<?php
$wordId = isset($_REQUEST['q']) ? intval($_REQUEST['q']) : 0;

if ($wordId <= 0) {
	http_response_code(400);
	exit;
}

$currentDate = date("Y-m-d H:i:s");

$db = new SQLite3('enemyvalues.sq3');

$stmt = $db->prepare("UPDATE UserChineseWords SET WordScore = WordScore + 1, LastEntered = :currentDate WHERE WordID = :wordId AND UserID = 'bubness'");
$stmt->bindValue(':currentDate', $currentDate, SQLITE3_TEXT);
$stmt->bindValue(':wordId', $wordId, SQLITE3_INTEGER);
$result = $stmt->execute();

if (!$result) {
	http_response_code(500);
}

unset($db);
