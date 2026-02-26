<?php
    header('Content-Type: application/json');
    include("db.php");

    $stmt = $pdo->prepare("SELECT * FROM regions LEFT JOIN attractions ON regions.id = attractions.region_id");
    $stmt->execute();

    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));