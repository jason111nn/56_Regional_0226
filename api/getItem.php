    <?php
header('Content-Type: application/json');
include("db.php");
$stmt = $pdo->prepare('SELECT * FROM `info_items` ORDER BY category DESC, id ASC');
$stmt->execute();
echo json_encode( $stmt->fetchAll(PDO::FETCH_ASSOC));
