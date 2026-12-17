package cn.shangan.life;

record Account(int id, String username, boolean admin, boolean changeRequired, long version) {}
