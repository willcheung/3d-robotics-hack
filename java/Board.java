// Compiled in the same disposable container as the learner's rule.
class Board {
    static final int NONE = 0, BLUE = 1, RED = 2, TIE = 3;
    private static final java.util.Scanner replies = new java.util.Scanner(System.in);
    private static int sequence = 0;

    private static int call(String op, Integer value) {
        String argument = value == null ? "" : ",\"value\":" + value;
        System.out.println("@robot {\"type\":\"command\",\"id\":" + (++sequence)
                + ",\"command\":{\"op\":\"" + op + "\"" + argument + "}}");
        System.out.flush();
        String reply = replies.nextLine();
        return reply.equals("null") ? 0 : Integer.parseInt(reply);
    }
    static int read(int pin) { return call("readPin", pin); }
    static int edge() { return call("pressEdge", null); }
    static int memory() { return call("winnerMemory", null); }
    static void output(int value) { call("driveOutput", value); }
}

