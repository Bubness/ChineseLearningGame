<?php
$timePlayed = isset($_REQUEST['q']) ? intval($_REQUEST['q']) : 0;

if ($timePlayed <= 0) {
	http_response_code(400);
	exit;
}

$db = new SQLite3('enemyvalues.sq3');

$stmt = $db->prepare("UPDATE UserInfo SET Playtime = Playtime + :timePlayed WHERE Username = 'bubness'");
$stmt->bindValue(':timePlayed', $timePlayed, SQLITE3_INTEGER);
$result = $stmt->execute();

if (!$result) {
	http_response_code(500);
}

unset($db);