-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: service_db
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `bays`
--

DROP TABLE IF EXISTS `bays`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `bays` (
  `bay_id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(30) NOT NULL,
  `type` varchar(30) NOT NULL,
  `hourly_rate` decimal(10,2) NOT NULL,
  `branch` varchar(50) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`bay_id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bays`
--

LOCK TABLES `bays` WRITE;
/*!40000 ALTER TABLE `bays` DISABLE KEYS */;
INSERT INTO `bays` VALUES (1,'Bay C1','General',3000.00,'Colombo','ACTIVE'),(2,'Bay C2','Wheel Alignment',3500.00,'Colombo','ACTIVE'),(3,'Bay K1','General',2800.00,'Kandy','ACTIVE'),(5,'Bay G1','General',2700.00,'Galle','ACTIVE'),(6,'Bay C3','General',3400.00,'Colombo','ACTIVE');
/*!40000 ALTER TABLE `bays` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bookings`
--

DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `bookings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `vehicle_id` int(11) NOT NULL,
  `bay_id` int(11) NOT NULL,
  `service_type` varchar(60) NOT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime NOT NULL,
  `cost` decimal(10,2) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'SCHEDULED',
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `vehicle_id` (`vehicle_id`),
  KEY `bay_id` (`bay_id`),
  CONSTRAINT `bookings_ibfk_1` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`vehicle_id`),
  CONSTRAINT `bookings_ibfk_2` FOREIGN KEY (`bay_id`) REFERENCES `bays` (`bay_id`),
  CONSTRAINT `CONSTRAINT_1` CHECK (`end_time` > `start_time`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bookings`
--

LOCK TABLES `bookings` WRITE;
/*!40000 ALTER TABLE `bookings` DISABLE KEYS */;
INSERT INTO `bookings` VALUES (1,1,1,'Full Service','2026-12-10 09:00:00','2026-12-10 12:00:00',9000.00,'SCHEDULED',NULL,'2026-11-28 05:52:24'),(2,2,3,'Oil Change','2026-12-11 10:00:00','2026-12-11 11:00:00',2800.00,'SCHEDULED',NULL,'2026-11-28 05:52:24'),(3,3,5,'Brake Inspection','2026-12-12 14:00:00','2026-12-12 16:00:00',5400.00,'SCHEDULED',NULL,'2026-11-28 05:52:24'),(4,1,1,'Oil Change','2026-06-05 09:00:00','2026-06-05 10:00:00',3000.00,'COMPLETED',NULL,'2026-11-28 05:52:24'),(5,4,1,'Oil Change','2027-01-06 09:00:00','2027-01-06 11:00:00',6000.00,'CANCELLED',NULL,'2026-11-29 04:43:31'),(6,4,1,'Oil Change','2027-01-05 09:00:00','2027-01-05 10:00:00',3000.00,'SCHEDULED',NULL,'2026-11-29 05:38:53'),(7,2,2,'Wheel Alignment','2027-01-05 09:00:00','2027-01-05 10:00:00',3500.00,'SCHEDULED',NULL,'2026-11-29 05:43:43');
/*!40000 ALTER TABLE `bookings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vehicles`
--

DROP TABLE IF EXISTS `vehicles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `vehicles` (
  `vehicle_id` int(11) NOT NULL AUTO_INCREMENT,
  `plate` varchar(15) NOT NULL,
  `make` varchar(40) NOT NULL,
  `model` varchar(40) NOT NULL,
  `year` int(11) NOT NULL,
  `owner_name` varchar(100) NOT NULL,
  `owner_phone` varchar(20) DEFAULT NULL,
  `owner_email` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`vehicle_id`),
  UNIQUE KEY `plate` (`plate`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vehicles`
--

LOCK TABLES `vehicles` WRITE;
/*!40000 ALTER TABLE `vehicles` DISABLE KEYS */;
INSERT INTO `vehicles` VALUES (1,'ABC-1001','Toyota','Corolla',2018,'John','0771111111','john@mail.com'),(2,'ABC-1002','Honda','Civic',2019,'Mary','0772222222','mary@mail.com'),(3,'ABC-1003','Suzuki','Alto',2015,'David','0773333333','david@mail.com'),(4,'ABC-1004','Nissan','Leaf',2020,'Sara','0774444444','sara@mail.com'),(8,'TEST-111','Toyota','Prius',2017,'Test user','0702753865','test123@mail.com');
/*!40000 ALTER TABLE `vehicles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'service_db'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-29 11:47:02
