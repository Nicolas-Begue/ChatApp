//* REQUIRE EXPRESS/HTTP/SOCKET.IO *//
var express = require("express");
var app = express();
var http = require("http").Server(app);
var io = require("socket.io")(http);

var users = [];

//* REDIRECTION DU SERVEUR HTTP VERS LES FICHIERS DU DOSSIER PUBLIC *//
app.use("/", express.static(__dirname + "/public"));

//* DÉMARRAGE DU SERVEUR SUR LE PORT 3000 *//
http.listen(3000, function () {
  console.log("Server is listening on *:3000");
});

//* HELPER FUNCTIONS *//

/**
 * Checks if a username already exists in the users list
 */
function isUsernameTaken(username) {
  for (var i = 0; i < users.length; i++) {
    if (users[i].username === username) {
      return true;
    }
  }
  return false;
}

/**
 * Sends existing online users to a newly connected socket
 */
function sendExistingUsers(socket) {
  for (var i = 0; i < users.length; i++) {
    socket.emit("user-login", users[i]);
  }
}

/**
 * Removes a user from the users list
 */
function removeUser(user) {
  var userIndex = users.indexOf(user);
  if (userIndex !== -1) {
    users.splice(userIndex, 1);
  }
}

/**
 * Handles user disconnection
 */
function handleDisconnect(socket, loggedUser) {
  if (loggedUser !== undefined) {
    console.log(loggedUser.username + " vient de se déconnecter");
    var serviceMessage = {
      text: loggedUser.username + " vient de se déconnecter",
      type: "logout",
    };
    socket.broadcast.emit("service-message", serviceMessage);
    removeUser(loggedUser);
    io.emit("user-logout", loggedUser);
  }
}

/**
 * Handles user login with validation
 */
function handleUserLogin(socket, user, loggedUser, callback) {
  // Validate user and check for duplicates
  if (user === undefined || isUsernameTaken(user.username)) {
    callback(false);
    return null;
  }

  // Add user to the list
  users.push(user);

  // Send confirmation message to the user
  var userServiceMessage = {
    text: 'Vous êtes connecté en tant que "' + user.username + '"',
    type: "login",
  };
  socket.emit("service-message", userServiceMessage);

  // Broadcast new user to all clients
  var broadcastMessage = {
    text: user.username + " vient de se connecter",
    type: "login",
  };
  socket.broadcast.emit("service-message", broadcastMessage);
  io.emit("user-login", user);

  callback(true);
  return user;
}

/**
 * Enriches message with user metadata and broadcasts it
 */
function handleMessage(message, loggedUser, myStatus, heureMsg, whatSocketId) {
  message.username = loggedUser.username;
  message.status = myStatus;
  message.heure = heureMsg;
  message.whatSocketId = whatSocketId;
  io.emit("message", message);
}

//* CONNECTION A SOCKET.IO *//
io.on("connection", function (socket) {
  //* DÉCLARATION DES VARIABLES *//
  var heureMsg;
  var whatSocketId;
  var myStatus;
  var loggedUser;

  //** AFFICHAGE DES UTILISATEURS EN LIGNE**/
  sendExistingUsers(socket);

  //* RÉCUPÉRATION DE L'HEURE DU MESSAGE *//
  socket.on("time", function (timeMsg) {
    heureMsg = timeMsg;
  });

  //* RÉCUPÉRATION DE L'ID DE L'ENVOYEUR *//
  socket.on("mySocketId", function (mySocketId) {
    whatSocketId = mySocketId;
  });

  //* GESTION DU STATUS DE L'UTILISATEUR *//
  socket.on("status", function (status) {
    myStatus = status;
    console.log(myStatus);
  });

  //* GESTION DE LA DÉCONNEXION *//
  socket.on("disconnect", function () {
    handleDisconnect(socket, loggedUser);
  });

  //* GESTION DE LA CONNEXION D'UN NOUVEL UTILISATEUR *//
  socket.on("user-login", function (user, callback) {
    var newLoggedUser = handleUserLogin(socket, user, loggedUser, callback);
    if (newLoggedUser !== null) {
      loggedUser = newLoggedUser;
    }
  });

  //* GESTION ET ENVOIE DU MESSAGES ET DE SES COMPOSANTS *//
  socket.on("message", function (message) {
    handleMessage(message, loggedUser, myStatus, heureMsg, whatSocketId);
  });
});
